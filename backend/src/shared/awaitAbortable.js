// Stop waiting on abort. The operation owns its cleanup and may settle later.
export async function awaitAbortable(operation, signal) {
  signal.throwIfAborted();
  let abort;
  const interrupted = new Promise((_, reject) => {
    abort = () => reject(signal.reason);
    signal.addEventListener("abort", abort, { once: true });
  });
  const running = Promise.resolve().then(() => {
    signal.throwIfAborted();
    return operation();
  });
  try {
    return await Promise.race([interrupted, running]);
  } finally {
    signal.removeEventListener("abort", abort);
  }
}
