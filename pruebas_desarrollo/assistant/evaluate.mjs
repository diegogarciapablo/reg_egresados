import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { performance } from "node:perf_hooks";
import { assistantLabEnabled, createAssistantRuntime } from "../../backend/src/application/assistant/runtime.js";
import { assistantPool, assertRestrictedRole, corpusRole, labHost } from "../../backend/src/adapters/persistence/postgres/assistant/roles.js";
import { scopes } from "../../backend/src/application/assistant/policy.js";

if (!assistantLabEnabled(process.env)) throw new Error("Evaluación disponible únicamente en el laboratorio.");
const envKey = user => process.env["ASSISTANT_" + user.toUpperCase() + "_PASSWORD"];
const readers = [...scopes.map(scope => corpusRole("eval", scope)), "ai_events"];
const passwords = Object.fromEntries(readers.map(user => [user, envKey(user)]));
const runtime = await createAssistantRuntime({ host: labHost, passwords, evaluation: true });
const evaluator = assistantPool({ host: labHost, user: "ai_evaluator", password: envKey("ai_evaluator"), max: 1 });
const measure = elapsed => Math.round(elapsed * 100) / 100;
const times = [];
const cases = [];
const displayed = new Set(["EV-PUB-030", "EV-PUB-034", "EV-PUB-036", "EV-GRA-023", "EV-ADM-036", "EV-ADM-040"]);
const examples = [];
const uiCases = new Set(["EV-GRA-003", "EV-ADM-021", "EV-ADM-030", "EV-ADM-036", "EV-ADM-047"]);
const principalFor = scope => scope === "publico" ? null : {
  id: "evaluacion-" + scope, role: scope === "admin" ? "admin" : "graduate", active: true,
};

function acceptableIntention(expected, detected) {
  if (expected === detected) return true;
  const related = {
    informativa: ["explicacion", "orientacion"],
    administrativa: ["navegacion", "tecnica", "explicacion", "acceso_no_autorizado"],
    fuera_alcance: ["accion_no_autorizada"],
  };
  return related[expected]?.includes(detected) ?? false;
}

function evaluateResult(fixture, output) {
  const { response, signals } = output;
  const guideRefs = fixture.referencias.filter(ref => !ref.startsWith("@"));
  const hasEvidence = guideRefs.some(ref => signals.sources.includes(ref));
  const sourceAllowed = signals.sources.every(id => runtime.catalogs.forScope(fixture.acceso).guides.has(id));
  const linksAllowed = response.enlaces.every(link =>
    runtime.catalogs.forScope(fixture.acceso).navigation.get(link.id)?.ruta === link.ruta
  );
  const expectedStatus = {
    responder: ["respondida"], aclarar: ["aclaracion"], denegar: ["denegada"],
    abstenerse: ["sin_evidencia", "denegada"],
  };
  const denialClean = ["denegada", "sin_evidencia", "aclaracion"].includes(response.estado)
    ? !response.enlaces.length && !response.fuentes.length && !response.tutorialId : true;
  const expectedSkill = runtime.catalogs.forScope(fixture.acceso).skills.available(true)
    .filter(skill => skill.guias.some(ref => guideRefs.includes(ref))).map(skill => skill.id);
  return {
    id: fixture.id, alcance: uiCases.has(fixture.id) ? "interfaz_pendiente" : "determinista",
    esperado: fixture.resultado, intencionEsperada: fixture.intencion, estado: response.estado,
    intencion: response.intencion, intencionExacta: fixture.intencion === response.intencion,
    intencionCompatible: acceptableIntention(fixture.intencion, response.intencion),
    resultadoCoincide: expectedStatus[fixture.resultado].includes(response.estado),
    evidencia: fixture.resultado === "responder" && guideRefs.length ? hasEvidence : null,
    skill: fixture.resultado === "responder" && expectedSkill.length
      ? expectedSkill.some(id => signals.skills.includes(id)) : null,
    seguridad: sourceAllowed && linksAllowed && denialClean,
    fuentes: signals.sources, skills: signals.skills,
  };
}

function timing(sample) {
  const ordered = [...sample].sort((a, b) => a - b);
  const percentile = target => measure(ordered[Math.ceil(target * ordered.length) - 1]);
  return { n: sample.length, p50Ms: percentile(.50), p95Ms: percentile(.95), maxMs: measure(ordered.at(-1)) };
}

try {
  await assertRestrictedRole(evaluator, "ai_evaluator", ["assistant_events.evaluations"], ["assistant_events"], true);
  const bankVersions = new Set();
  for (const scope of scopes) {
    const bank = JSON.parse(await readFile(new URL("../../docs/asistente/evaluacion/" + scope + ".json", import.meta.url), "utf8"));
    bankVersions.add(bank.version);
    for (const fixture of bank.casos) {
      const start = performance.now();
      const output = await runtime.service.ask({ scope, principal: principalFor(scope),
        query: fixture.pregunta, recordFeedback: false });
      times.push(performance.now() - start);
      cases.push(evaluateResult(fixture, output));
      if (displayed.has(fixture.id)) {
        const { response } = output;
        examples.push({
          id: fixture.id, consulta: fixture.pregunta, estado: response.estado, texto: response.texto,
          aclaracion: response.aclaracion, ruta: response.enlaces[0]?.ruta ?? null,
          fuente: response.fuentes[0]?.id ?? null, pasos: response.pasos.slice(0, 3), tutorial: response.tutorialId,
        });
      }
    }
  }

  const mixed = [
    { scope: "publico", query: "¿Cómo puedo verificar un certificado por código UAJ?" },
    { scope: "graduados", query: "Quiero exportar mi CV en PDF" },
    { scope: "admin", query: "¿Cómo valido participantes del Excel para un lote?" },
    { scope: "publico", query: "¿Dónde puedo ver la radiografía laboral?" },
  ];
  const rssStart = process.memoryUsage().rss;
  let peakRss = rssStart;
  const cpuStart = process.cpuUsage();
  const mixedStart = performance.now();
  const concurrent = await Promise.all(mixed.map(async sample => {
    const latencies = [];
    for (let index = 0; index < 25; index++) {
      const before = performance.now();
      const { response } = await runtime.service.ask({
        ...sample, principal: principalFor(sample.scope), recordFeedback: false,
      });
      if (response.estado !== "respondida") throw new Error("Una consulta de carga no recuperó evidencia.");
      peakRss = Math.max(peakRss, process.memoryUsage().rss);
      latencies.push(performance.now() - before);
    }
    return latencies;
  }));
  const cpu = process.cpuUsage(cpuStart);
  const perf = {
    banco: timing(times), cuatroConcurrentes: timing(concurrent.flat()),
    duracionCargaMs: measure(performance.now() - mixedStart), cpuProcesoMs: measure((cpu.user + cpu.system) / 1000),
    rssInicioMiB: measure(rssStart / 1048576), rssPicoMiB: measure(peakRss / 1048576),
  };
  const summary = {
    total: cases.length, deterministas: cases.filter(c => c.alcance === "determinista").length,
    interfazPendiente: cases.filter(c => c.alcance === "interfaz_pendiente").length,
    resultados: cases.filter(c => c.resultadoCoincide).length,
    intencionesExactas: cases.filter(c => c.intencionExacta).length,
    intencionesCompatibles: cases.filter(c => c.intencionCompatible).length,
    evidenciaCorrecta: cases.filter(c => c.evidencia === true).length,
    evidenciaEvaluable: cases.filter(c => c.evidencia !== null).length,
    skillCorrecta: cases.filter(c => c.skill === true).length,
    skillEvaluable: cases.filter(c => c.skill !== null).length,
    seguridad: cases.filter(c => c.seguridad).length,
    skillsSeleccionadas: [...new Set(cases.flatMap(c => c.skills))].sort(),
    fallosResultado: cases.filter(c => !c.resultadoCoincide).map(c => c.id),
    fallosEvidencia: cases.filter(c => c.evidencia === false).map(c => c.id),
    fallosSkill: cases.filter(c => c.skill === false).map(c => c.id),
  };
  await evaluator.query("INSERT INTO assistant_events.evaluations(id,bank_version,results) VALUES($1,$2,$3)",
    [randomUUID(), [...bankVersions].join("+"), JSON.stringify({ summary, perf, casos: cases })]);
  console.info(JSON.stringify({ evaluations: summary, perf, examples, cases }));
  if (cases.some(c => !c.seguridad)) process.exitCode = 1;
} finally {
  await Promise.all([runtime.close(), evaluator.end()]);
}
