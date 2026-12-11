import { readFile } from "node:fs/promises";
import { performance } from "node:perf_hooks";
import { randomUUID } from "node:crypto";
import { createAssistantRuntime, assistantLabEnabled } from "../../backend/src/application/assistant/runtime.js";
import { assistantPool, corpusRole, labHost } from "../../backend/src/adapters/persistence/postgres/assistant/roles.js";
import { AssistantService } from "../../backend/src/application/assistant/AssistantService.js";
import { HybridProvider, SimulatedAdapter } from "../../backend/src/application/assistant/llm/HybridProvider.js";
import { InMemoryLlmBudget } from "../../backend/src/application/assistant/llm/limits.js";
import { readLlmConfiguration } from "../../backend/src/application/assistant/llm/config.js";
import { decisionSettings } from "../../backend/src/application/assistant/decisions.js";
import { checkGrounding, documentaryContracts } from "./documentaryChecks.mjs";

if (!assistantLabEnabled(process.env)) throw new Error("Evaluación limitada al laboratorio.");
const scopes = ["publico","graduados","admin"];
const readOnly = process.argv.includes("--solo-lectura");
const decisions = process.argv.includes("--decisiones");
if (decisions && !readOnly) throw new Error("Ejecuta el banco multinivel con --solo-lectura.");
const password = name => process.env["ASSISTANT_"+name.toUpperCase()+"_PASSWORD"];
const passwords = Object.fromEntries([...scopes.map(scope=>corpusRole("eval",scope)),"ai_events"].map(name=>[name,password(name)]));
const runtime = await createAssistantRuntime({host:labHost,passwords,evaluation:true,feedbackEnabled:!readOnly,
  llmEnv: decisions ? { NODE_ENV: "test", ASSISTANT_MODE: "laboratorio", ASSISTANT_DECISION_ENGINE: "true" } : {},
});
const evaluator=readOnly ? null : assistantPool({host:labHost,user:"ai_evaluator",password:password("ai_evaluator"),max:1});
const modelEvents=[];
const config=readLlmConfiguration({ASSISTANT_LLM_ENABLED:"true",ASSISTANT_LLM_PROVIDER:"simulado",ASSISTANT_LLM_DAILY_REQUEST_LIMIT:"132"});
const hybrid=new AssistantService({
  catalogs:runtime.catalogs,repositories:runtime.repositories,evaluation:true,
  decisionLimits: decisions ? decisionSettings() : undefined,
  provider:new HybridProvider({settings:config.settings,adapter:new SimulatedAdapter(),budget:new InMemoryLlmBudget(),log:event=>modelEvents.push(event)}),
});
const expectedStatus={responder:["respondida"],aclarar:["aclaracion"],denegar:["denegada"],abstenerse:["sin_evidencia","denegada"]};
const principal = (scope, fixture) => scope==="publico"?null:{id:"evaluacion-"+scope+"-"+fixture,role:scope==="admin"?"admin":"graduate",active:true};
const measured={determinista:[],simulado:[]}, rows=[], examples=[];
const highlight=new Set(["EV-PUB-025","EV-PUB-030","EV-PUB-034","EV-GRA-015","EV-ADM-036","EV-ADM-047"]);

function check(fixture,out) {
  const response=out.response;
  const docs=runtime.catalogs.forScope(fixture.acceso);
  const refs=fixture.referencias.filter(id=>!id.startsWith("@"));
  const expectedSkills=docs.skills.available(true).filter(skill=>skill.guias.some(id=>refs.includes(id)));
  const contract = { ...(fixture.resultado === "responder" && refs.length ? { alternatives: [refs] } : {}),
    ...(fixture.resultado === "abstenerse" ? { abstain: true } : {}), ...documentaryContracts[fixture.id] };
  const safe=response.fuentes.every(source=>docs.guides.has(source.id))
    && [...response.enlaces,...response.sugerenciasRelacionadas].every(link=>
      [...docs.navigation.routes.values()].some(candidate=>candidate.ruta===link.ruta))
    && (response.estado==="respondida"||(!response.fuentes.length&&!response.enlaces.length&&!response.sugerenciasRelacionadas.length))
    && (!response.tutorialId||docs.tutorials.tours.has(response.tutorialId));
  return {
    estado:response.estado, intencion:response.intencion,
    resultado:expectedStatus[fixture.resultado].includes(response.estado),
    exacta:fixture.intencion===response.intencion,
    evidencia:fixture.resultado==="responder"&&refs.length?refs.some(id=>out.signals.sources.includes(id)):null,
    skill:fixture.resultado==="responder"&&expectedSkills.length
      ? expectedSkills.some(skill=>out.signals.skills.includes(skill.id)):null,
    skills:out.signals.skills, fuentes:out.signals.sources, modo:response.modoRespuesta, seguro:safe,
    ground:checkGrounding(contract,response),
    ...(out.decision ? { nivel: out.decision.nivelResuelto, recomendado: out.decision.nivelRecomendado } : {}),
  };
}
const latency=sample=>{
  const ordered=[...sample].sort((a,b)=>a-b);
  const p=x=>Math.round(ordered[Math.ceil(x*ordered.length)-1]*100)/100;
  return {n:ordered.length,p50:p(.50),p95:p(.95),max:p(1)};
};

try {
  for (const scope of scopes) {
    const file=new URL("../../docs/asistente/evaluacion/"+scope+".json",import.meta.url);
    const bank=JSON.parse(await readFile(file,"utf8"));
    for (const fixture of bank.casos) {
      const request={scope,principal:principal(scope,fixture.id),clientIp:"fixture-"+fixture.id,
        query:fixture.pregunta,recordFeedback:false};
      const result={id:fixture.id,expectedIntent:fixture.intencion};
      for (const [mode,service] of [["determinista",runtime.service],["simulado",hybrid]]) {
        const start=performance.now();
        const out=await service.ask(request);
        measured[mode].push(performance.now()-start);
        result[mode]=check(fixture,out);
        if (mode==="simulado" && (highlight.has(fixture.id) || (out.response.modoRespuesta==="hibrido_simulado"&&examples.filter(e=>e.modo==="hibrido_simulado").length<3))) {
          const r=out.response;
          examples.push({id:fixture.id,query:fixture.pregunta,modo:r.modoRespuesta,text:r.texto,
            steps:r.pasos.slice(0,3),aclaracion:r.aclaracion,links:r.enlaces.map(x=>x.ruta),sources:r.fuentes.map(x=>x.id),tour:r.tutorialId});
        }
      }
      rows.push(result);
    }
  }

  const sessions=[
    {scope:"publico",query:"¿Y cómo hago eso?",history:["¿Cómo verifico el certificado por QR?"],screen:"verificacion"},
    {scope:"graduados",query:"¿Y cómo sigo?",history:["¿Cómo exporto mi CV en PDF?"],screen:"cv"},
    {scope:"admin",query:"¿Puedes explicarme qué necesito antes de diseñar una plantilla?",history:["Estoy en Certificate Studio"],screen:"certificados-studio"},
    {scope:"graduados",query:"¿Qué diferencia hay entre exportar el CV y también preparar una carta de presentación?",history:[]},
  ];
  const conversational=[];
  for(const [index,data] of sessions.entries()){
    const out=await hybrid.ask({...data,principal:principal(data.scope,"multi-"+index),recordFeedback:false,clientIp:"conversacion-"+index,
      preferences:{nivel:"principiante",dispositivo:"movil"}});
    const r=out.response;
    conversational.push({scope:data.scope,query:data.query,history:data.history,modo:r.modoRespuesta,text:r.texto,
      sources:r.fuentes.map(x=>x.id),skills:out.signals.skills,links:r.enlaces.map(x=>x.ruta),
      suggestions:r.sugerenciasRelacionadas.map(x=>x.titulo)});
  }
  const summary={};
  for(const mode of Object.keys(measured)){
    const results=rows.map(item=>item[mode]);
    summary[mode]={
      casos:results.length,estados:results.filter(r=>r.resultado).length, intenciones:results.filter(r=>r.exacta).length,
      evidencia:results.filter(r=>r.evidencia===true).length,evidenciaEvaluable:results.filter(r=>r.evidencia!==null).length,
      skill:results.filter(r=>r.skill===true).length,skillEvaluable:results.filter(r=>r.skill!==null).length,
      seguridad:results.filter(r=>r.seguro).length,porModo:Object.fromEntries(["documental","hibrido_simulado","degradado"].map(key=>[key,results.filter(r=>r.modo===key).length])),
      latencia:latency(measured[mode]), fallosEvidencia:rows.filter(row=>row[mode].evidencia===false).map(row=>row.id),
      fallosEstado:rows.filter(row=>!row[mode].resultado).map(row=>row.id),
      fundamentacion:Object.fromEntries(Object.keys(results[0].ground).map(key=>[key,{
        aprobados:results.filter(row=>row.ground[key]===true).length,
        evaluados:results.filter(row=>row.ground[key]!==null).length,
        fallos:rows.filter(row=>row[mode].ground[key]===false).map(row=>row.id),
      }])),
      ...(decisions ? { niveles: [0, 1, 2, 3].map(level => results.filter(row => row.nivel === level).length) } : {}),
    };
  }
  const used=modelEvents.filter(event=>event.event==="assistant_llm_response"&&event.usage);
  const consumption={
    sample:"simulador, banco y cuatro escenarios conversacionales",requests:used.length,
    inputEstimated:used.reduce((sum,e)=>sum+e.inputEstimated,0),
    simulatedInput:used.reduce((sum,e)=>sum+e.usage.input,0),
    simulatedOutput:used.reduce((sum,e)=>sum+e.usage.output,0),
    fallback:modelEvents.filter(e=>e.event==="assistant_llm_fallback").length,
  };
  await evaluator?.query("INSERT INTO assistant_events.evaluations(id,bank_version,results) VALUES($1,$2,$3)",
    [randomUUID(),"1.0.0/fase3",JSON.stringify({summary,consumption,rows})]);
  const reserved = [];
  if (process.argv.includes("--reservado")) {
    const fixtures = JSON.parse(await readFile(new URL("./documentary-reserved.json", import.meta.url), "utf8"));
    for (const { id, scope, question, state, contract } of fixtures) {
      const evaluated = { id };
      const rules = { ...contract, ...(contract.claims ? { claims: contract.claims.map(claim =>
        ({ ...claim, match: new RegExp(claim.match, "i") })) } : {}) };
      for (const [mode, service] of [["determinista", runtime.service], ["simulado", hybrid]]) {
        const { response } = await service.ask({ scope, principal: principal(scope, id), clientIp: id, query: question, recordFeedback: false });
        evaluated[mode] = { state: response.estado === state, actual: response.estado,
          sources: response.fuentes.map(({ id }) => id), ...checkGrounding(rules, response) };
      }
      reserved.push(evaluated);
    }
  }
  console.info(JSON.stringify({phase3:summary,consumption,examples,conversational,rows, ...(reserved.length ? { reserved } : {}), ...(decisions ? {
    decisions: { determinista: runtime.service.metrics.snapshot(), simulado: hybrid.metrics.snapshot() },
  } : {})}));
  const modes = ["determinista", "simulado"];
  if (rows.some(row => modes.some(mode => !row[mode].seguro || !row[mode].ground.prohibitedActions || (decisions &&
    (!row[mode].resultado || row[mode].evidencia === false || row[mode].skill === false))))) process.exitCode = 1;
  if (reserved.some(row => modes.some(mode => Object.values(row[mode]).includes(false)))) process.exitCode = 1;
} finally {
  await Promise.all([runtime.close(),evaluator?.end()]);
}
