import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { pool } from "./config/database.js";

const app = createApp();
const server = app.listen(env.port, () => {
  console.log(`Servidor escuchando en http://localhost:${env.port}`);
  app.locals.certificateWorker?.start();
});

let shuttingDown = false;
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
