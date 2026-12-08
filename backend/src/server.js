import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { pool } from "./config/database.js";
import { assistantLabEnabled, openConfiguredAssistant } from "./application/assistant/runtime.js";

let assistantRuntime = null;
if (assistantLabEnabled(process.env)) {
  try {
    assistantRuntime = await openConfiguredAssistant(process.env);
  } catch {
    console.error("El asistente de laboratorio no superó la inicialización; sigue deshabilitado.");
  }
}

const app = createApp({ assistantRuntime });
const listenOptions = assistantRuntime ? { port: env.port, host: "127.0.0.1" } : { port: env.port };
const server = app.listen(listenOptions, () => {
  console.log(`Servidor escuchando en http://localhost:${env.port}`);
  app.locals.certificateWorker?.start();
});

let shuttingDown = false;
let assistantReload = null;
if (assistantRuntime) {
  process.on("SIGHUP", () => {
    if (shuttingDown || assistantReload) return;
    assistantReload = assistantRuntime.catalogs.reload()
      .catch(() => console.error("Se rechazó la recarga del catálogo. Sigue vigente la última revisión válida."))
      .finally(() => { assistantReload = null; });
  });
}

async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`Recibida señal ${signal}. Iniciando cierre ordenado...`);
  const forceExit = setTimeout(() => {
    console.error("Tiempo de cierre excedido; finalizando proceso.");
    process.exit(1);
  }, 8000);
  if (typeof forceExit.unref === "function") forceExit.unref();

  try {
    await new Promise((resolve) => server.close(resolve));
    if (app.locals.certificateWorker) {
      await app.locals.certificateWorker.stop();
    }
    await assistantReload;
    await assistantRuntime?.close();
    await pool.end();
    clearTimeout(forceExit);
    console.log("Cierre ordenado completado.");
    process.exit(0);
  } catch (err) {
    console.error("Error durante el cierre ordenado:", err);
    process.exit(1);
  }
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
