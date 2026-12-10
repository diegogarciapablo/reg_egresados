import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { connectivityCases, runConnectivityTrial, trialBudget } from "../src/application/assistant/agents/syntheticTrial.js";
import { intelligenceBank } from "../src/application/assistant/agents/intelligenceBank.js";

const args = process.argv.slice(2);
const isolated = process.platform === "linux" && process.env.ALUMNI_EVALUATOR_ISOLATED === "1"
  && !["DB_HOST", "DB_NAME", "PGHOST", "DATABASE_URL", "ASSISTANT_PGHOST"].some(key => process.env[key]);
if (!args.length || args.join(" ") === "--plan") {
  console.log(JSON.stringify({ mode: "plan_sin_red", requestsMade: 0, limits: trialBudget, cases: connectivityCases }, null, 2));
} else if (args.join(" ") === "--intelligence-plan") {
  console.log(JSON.stringify({ mode: "banco_sin_red", requestsMade: 0, ...intelligenceBank }, null, 2));
} else if (args.length === 3 && args[0] === "--execute" && isolated) {
  try {
    const sources = [...args.slice(1), "/run/secrets/alumni_evaluator_approval_ed25519.pub"];
    const [payload, signature, publicKey] = await Promise.all(sources.map(file => readFile(file, "utf8")));
    const report = await runConnectivityTrial({ payload, signature: signature.trim(), publicKey, env: process.env,
      async claim(id) {
        const directory = path.resolve(".assistant-lab", "receipts");
        await mkdir(directory, { recursive: true });
        await writeFile(path.join(directory, id + ".lock"), "Ensayo reservado\n", { flag: "wx" });
      } });
    console.log(JSON.stringify(report, null, 2));
    if (!report.completed) process.exitCode = 1;
  } catch { console.error("Ensayo detenido por autorización, credenciales, reserva o configuración inválida."); process.exitCode = 1; }
} else {
  console.error("Modo bloqueado. Ejecutar sin argumentos para consultar el plan.");
  process.exitCode = 1;
}
