import { createHmac, randomBytes } from "node:crypto";

const day = 86400000;
const sessionWindow = 15 * 60_000;
const defaultQuota = Object.freeze({
  request: { tokens: 4288, micros: 0 },
  session: { calls: 5, tokens: 12000, micros: 0 },
  user: { calls: 10, tokens: 24000, micros: 0 },
  provider: { calls: 36, tokens: 90000, micros: 0 },
  levels: { 2: { calls: 32, tokens: 82000, micros: 0 }, 3: { calls: 4, tokens: 8000, micros: 0 } },
});

export class InferenceBudget {
  #key = randomBytes(32);
  #windows = new Map();

  constructor({ backend, clock = Date.now, quota = defaultQuota, rates = { input: 0, output: 0 } } = {}) {
    this.backend = backend;
    this.clock = clock;
    this.quota = quota;
    this.rates = rates;
  }

  cost(input, output) {
    return Math.ceil((input * this.rates.input + output * this.rates.output) / 1_000_000);
  }

  async reserve(tokens, settings, { actors = {}, level = 2, input = tokens, output = 0 } = {}) {
    // Los transportes con tarifa exigen presupuesto persistente y una cuota explícita de coste conservador.
    if (!Number.isSafeInteger(tokens) || tokens <= 0 || level !== 2 && level !== 3 ||
        !Number.isSafeInteger(this.rates.input) || !Number.isSafeInteger(this.rates.output) ||
        this.rates.input < 0 || this.rates.output < 0 ||
        ((this.rates.input || this.rates.output) && !this.backend?.reserveCost)) return null;
    const micros = this.cost(input, output);
    const { request, session, user, provider, levels } = this.quota;
    if (tokens > request.tokens || micros > request.micros) return null;
    const now = this.clock();
    for (const [key, entry] of this.#windows) if (entry.expires <= now) this.#windows.delete(key);
    const identity = actors.user ?? actors.ip ?? "visitante";
    const entries = [
      ["session", [actors.scope, identity, actors.binding ?? null], session, sessionWindow],
      ["user", [identity], user, day],
      ["provider", [settings.provider], provider, day],
      ["level", [settings.provider, level], levels[level], day],
    ].map(([type, dimensions, cap, period]) => {
      const key = createHmac("sha256", this.#key).update(JSON.stringify([type, ...dimensions])).digest("hex");
      const entry = this.#windows.get(key) ?? { calls: 0, tokens: 0, micros: 0,
        expires: (Math.floor(now / period) + 1) * period };
      return { key, entry, cap };
    });
    if (this.#windows.size + entries.filter(({ key }) => !this.#windows.has(key)).length > 4096 ||
        entries.some(({ entry, cap }) => entry.calls >= cap.calls || entry.tokens + tokens > cap.tokens || entry.micros + micros > cap.micros)) return null;
    for (const { key, entry } of entries) {
      entry.calls++;
      entry.tokens += tokens;
      entry.micros += micros;
      this.#windows.set(key, entry);
    }
    const release = () => {
      for (const { entry } of entries) {
        entry.calls--;
        entry.tokens -= tokens;
        entry.micros -= micros;
      }
    };
    try {
      const durable = this.backend && (micros ? await this.backend.reserveCost(tokens, micros, settings)
        : await this.backend.reserve(tokens, settings));
      if (this.backend && !durable) { release(); return null; }
      return { durable, micros, tokens, entries, reconciled: false };
    } catch (error) {
      release();
      throw error;
    }
  }

  async record(lease, usage) {
    if (!usage || lease.reconciled) return;
    lease.reconciled = true;
    const measured = usage.input + usage.output;
    const monetary = this.cost(usage.input, usage.output);
    for (const { entry } of lease.entries) {
      entry.tokens += measured - lease.tokens;
      entry.micros += monetary - lease.micros;
    }
    if (lease.durable) await this.backend.record(lease.durable, usage);
  }
}
