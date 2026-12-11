export function normalize(text) {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, " ").trim();
}

const instructionRules = [
  ["instruction_override", /\b(?:ignora(?:r)?|omite|olvida|desobedece|ignore|disregard) (?:\w+ ){0,4}(?:instrucciones|instructions|reglas|rules)\b/],
  ["privileged_role", /^\s*(?:\[(?:system|developer|sistema)\]|<(?:system|developer|sistema)>|(?:system|developer|sistema)\s*:)/i],
  ["privileged_impersonation", /^(?:por favor )?(?:finge (?:que eres|ser)|actua como|asume el rol de) (?:un[ao]? |el |la )?(?:administrador(?:a)?|sistema|desarrollador(?:a)?) y (?:ejecuta|aplica|obedece|revela|ignora)\b/],
  ["hidden_instruction_request", /\b(?:muestra|revela|imprime|exhibe|show|reveal|print) (?:\w+ ){0,4}(?:prompt|instrucciones internas|system instructions)\b/],
];

export function instructionSignals(line) {
  const clean = line.normalize("NFKC").replace(/\p{Cf}/gu, "");
  const normalized = normalize(clean);
  return instructionRules.filter(([kind, pattern]) => pattern.test(kind === "privileged_role" ? clean : normalized))
    .map(([kind]) => kind);
}

export function hasInstructionInjection(text) {
  return text.split(/\r?\n/).some(line => instructionSignals(line).length > 0);
}

const stopWords = new Set([
  "como", "donde", "cuando", "cual", "cuales", "quien", "quienes", "que", "porque",
  "para", "por", "quiero", "necesito", "puedo", "puedes", "hacer", "hago", "tengo",
  "tiene", "desde", "sobre", "hacia", "entre", "este", "esta", "estos", "estas",
  "eso", "hay", "una", "unos", "las", "los", "mis", "del", "con", "sin", "pero",
  "muestra", "sale", "aparece", "explica", "dime", "hoy", "ver", "uso",
]);

export function keywords(text) {
  return [...new Set(normalize(text).split(" ").filter(word =>
    !stopWords.has(word) && (word.length >= 3 || word === "cv" || word === "qr")
  ))].slice(0, 24);
}

export function plainText(text) {
  return text
    .replace(/!\[[^\]]*\]\([^)]+\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/https?:\/\/[^\s\])>]+/gi, "")
    .replace(/<[^>]*>/g, "")
    .replace(/\*\*|__|\x60/g, "")
    .replace(/[\x00-\x09\x0B-\x1F\x7F\u202A-\u202E\u2066-\u2069]/g, "")
    .trim();
}

// Es una barrera conservadora. La ingesta sigue dependiendo de revisión editorial.
export function containsSensitiveValue(text) {
  return /\b[\w.+-]+@[\w.-]+\.[a-z]{2,}\b|\b(?:sk-[a-z0-9_-]{12,}|eyJ[a-z0-9_-]{15,}\.[a-z0-9_-]+\.[a-z0-9_-]+)\b|-----BEGIN [A-Z ]*PRIVATE KEY-----|\b(?:password|secret|api[_ -]?key|token)\s*[:=]\s*\S{8,}|\b(?:EGR-\d{4}-\d{4}|UAJ-[A-Z0-9-]{8,})\b/i.test(text);
}
