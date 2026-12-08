import { openOriginalLocalRuntime } from "../src/application/assistant/originalLocalRuntime.js";
import { originalLocalOrigin, startOriginalAssistantGateway } from "../src/adapters/http/originalAssistantGateway.js";

async function run() {
  const runtime = await openOriginalLocalRuntime(process.env);
  try {
    const gateway = await startOriginalAssistantGateway({ runtime, upstream: new URL("http://egresados_frontend") });
    let closing = false;
    const stop = async () => {
      if (closing) return;
      closing = true;
      gateway.close();
      await runtime.close();
    };
    process.once("SIGTERM", stop);
    process.once("SIGINT", stop);
    console.info("Red Alumni con datos originales y asistente documental local en " + originalLocalOrigin);
  } catch (error) {
    await runtime.close();
    throw error;
  }
}

try { await run(); }
catch {
  console.error("El acceso local integrado no superó las verificaciones de arranque.");
  process.exitCode = 1;
}
