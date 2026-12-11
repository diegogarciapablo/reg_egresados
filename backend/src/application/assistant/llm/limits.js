import { LlmFailure, tokenBudget } from "./contract.js";

export function measuredUsage(usage) {
  if (!Number.isInteger(usage?.prompt_tokens) || !Number.isInteger(usage?.completion_tokens)
      || Math.min(usage.prompt_tokens, usage.completion_tokens) < 0
      || Math.max(usage.prompt_tokens, usage.completion_tokens) > 1000000) return null;
  return { input: usage.prompt_tokens, output: usage.completion_tokens };
}

// Sólo se utiliza en pruebas sin PostgreSQL. El runtime cablea la cuota persistente.
export class InMemoryLlmBudget {
  constructor() { this.days = new Map(); }

  async reserve(tokens, settings) {
    const day = new Date().toLocaleDateString("en-CA", { timeZone: "America/La_Paz" });
    if (!this.days.has(day)) {
      this.days.clear();
      this.days.set(day, { requests: 0, tokens: 0 });
    }
    const record = this.days.get(day);
    if (record.requests >= settings.dailyRequests || record.tokens + tokens > settings.dailyTokens) return null;
    record.requests++;
    record.tokens += tokens;
    return day;
  }

  async record() {}
}

function waitFor(task, signal) {
  signal.throwIfAborted();
  return new Promise((resolve, reject) => {
    const abort = () => reject(new LlmFailure(signal.reason?.name === "AbortError" ? "cancelada" : "timeout"));
    signal.addEventListener("abort", abort, { once: true });
    Promise.resolve().then(() => { signal.throwIfAborted(); return task(); }).then(resolve, reject).finally(() => {
      signal.removeEventListener("abort", abort);
    });
  });
}

export class ModelLimits {
  constructor({ settings, budget, log = () => {}, clock = Date.now }) {
    this.settings = settings;
    this.budget = budget;
    this.log = log;
    this.clock = clock;
    this.pending = new Map();
    this.cache = new Map();
    this.usageWindow = new Map();
    this.running = 0;
    this.transportRunning = 0;
    this.failed = 0;
    this.openUntil = 0;
  }

  use(key, actors, packet, signal, generate, { attempts = 2, level = 2 } = {}) {
    if (signal.aborted) throw new LlmFailure(signal.reason?.name === "AbortError" ? "cancelada" : "timeout");
    const now = this.clock();
    const { user, ip } = actors;
    if (!this.takeLimits([[user && "user:" + user, this.settings.userPerMinute], ["ip:" + (ip ?? "interno"), this.settings.ipPerMinute]], now)) {
      throw new LlmFailure("limite_cliente");
    }
    const existing = this.pending.get(key);
    if (existing) return waitFor(() => existing.then(x => ({ ...x, cached: true, usage: null })), signal);
    const cached = this.cache.get(key);
    if (cached?.until > now) return { plan: cached.plan, cached: true, usage: null };
    if (this.openUntil > now) throw new LlmFailure("circuito_abierto");
    if (Math.max(this.running, this.transportRunning) >= this.settings.concurrency) throw new LlmFailure("limite_concurrencia");
    this.running++;
    const promise = this.request(packet, signal, generate, attempts, actors, level).then(result => {
      if (key && this.settings.cacheSeconds) {
        if (this.cache.size >= 128) this.cache.delete(this.cache.keys().next().value);
        this.cache.set(key, { plan: result.plan, until: this.clock() + this.settings.cacheSeconds * 1000 });
      }
      return { ...result, cached: false };
    }).finally(() => { this.running--; if (key) this.pending.delete(key); });
    if (key) this.pending.set(key, promise);
    return promise;
  }

  takeLimits(entries, now) {
    for (const [key, item] of this.usageWindow) if (item.until <= now) this.usageWindow.delete(key);
    const active = entries.filter(([key]) => key);
    if (this.usageWindow.size >= 1024 && active.some(([key]) => !this.usageWindow.has(key))) return false;
    if (active.some(([key, limit]) => (this.usageWindow.get(key)?.count ?? 0) >= limit)) return false;
    for (const [key] of active) {
      const item = this.usageWindow.get(key) ?? { until: now + 60000, count: 0 };
      item.count++;
      this.usageWindow.set(key, item);
    }
    return true;
  }

  async request(packet, signal, generate, attempts, actors, level) {
    const deadline = AbortSignal.any([signal, AbortSignal.timeout(this.settings.timeoutMs)]);
    for (let attempt = 0; attempt < attempts; attempt++) {
      const input = packet.securityInputBudget ?? tokenBudget(packet.messages);
      const output = this.settings.maxOutputTokens;
      const lease = await waitFor(() => this.budget.reserve(input + output, this.settings, { actors, level, input, output }), deadline);
      if (!lease) throw new LlmFailure("limite_diario");
      try {
        const result = await waitFor(async () => {
          this.transportRunning++;
          try { return await generate(packet, deadline); }
          finally { this.transportRunning--; }
        }, deadline);
        const usage = measuredUsage(result.usage);
        if (usage) this.budget.record(lease, usage).catch(() => {});
        this.failed = 0;
        return { plan: result.plan, usage };
      } catch (error) {
        const failure = error instanceof LlmFailure ? error : new LlmFailure(deadline.aborted
          ? (deadline.reason?.name === "AbortError" ? "cancelada" : "timeout") : "error_proveedor");
        failure.measuredUsage = measuredUsage(failure.usage);
        if (failure.measuredUsage) this.budget.record(lease, failure.measuredUsage).catch(() => {});
        this.log({ event: "assistant_llm_attempt_failed", reason: failure.code, attempt: attempt + 1 });
        if (failure.code === "cancelada") throw failure;
        if (failure.retryAfterMs) this.openUntil = this.clock() + failure.retryAfterMs;
        if (++this.failed >= 3) this.openUntil = Math.max(this.openUntil, this.clock() + 30000);
        if (!(failure.retryable && attempt + 1 < attempts && !deadline.aborted && this.openUntil <= this.clock())) throw failure;
      }
    }
  }
}
