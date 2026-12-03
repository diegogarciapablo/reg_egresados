export function normalizeVerificationCode(value) {
  const compact = value.toUpperCase().replace(/[\s\-‐‑‒–—]+/gu, "");
  const match = /^(?:UAJ)?([A-Z0-9]{4})([A-Z0-9]{4})([A-Z0-9]{4})$/.exec(compact);
  return match ? `UAJ-${match[1]}-${match[2]}-${match[3]}` : null;
}
