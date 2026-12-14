import { randomBytes } from "node:crypto";
import { publicVerificationUrl, renderCertificate } from "./pdf.js";

const CODE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
function generateCode() {
  const bytes = randomBytes(12);
  let raw = "";
  for (let i = 0; i < 12; i += 1) raw += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  return `UAJ-${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}`;
}

export class CertificateBatchWorker {
  constructor(repo, getVerificationBase) {
    this.repo = repo;
    this.getVerificationBase = getVerificationBase;
    this.stopped = false;
    this.running = false;
    this.timer = null;
    this.activeRunPromise = null;
  }

  async start() {
    this.schedule(500);
  }

  nudge() {
    if (this.stopped || this.running) return;
    clearTimeout(this.timer);
    this.schedule(25);
  }

  schedule(ms) {
    if (this.stopped) return;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.activeRunPromise = this.tick().finally(() => {
        this.activeRunPromise = null;
      });
    }, ms);
    if (typeof this.timer.unref === "function") this.timer.unref();
  }

  async tick() {
    if (this.stopped || this.running) return;
    this.running = true;
    const contextCache = new Map();
    try {
      while (!this.stopped) {
        let jobs;
        try {
          await this.repo.recoverStaleJobs();
          jobs = await this.repo.claimNextJobs(1);
        } catch (err) {
          if (err?.code === "42P01") break; // Migration 017 not applied yet
          throw err;
        }
        if (!jobs.length) break;

        for (const job of jobs) {
          if (this.stopped) break;
          const heartbeat = setInterval(() => {
            this.repo.renewBatchJobLease(job).catch(error => {
              console.error("CertificateBatchWorker lease renewal error:", error.message);
            });
          }, 30000);
          heartbeat.unref();
          try {
            let ctx = contextCache.get(job.batchId);
            if (!ctx) {
              if (contextCache.size >= 3) contextCache.clear();
              ctx = await this.repo.getBatchJobContext(job.batchId);
              if (!ctx) throw new Error("Contexto de lote no encontrado.");
              contextCache.set(job.batchId, ctx);
            }
            const base = this.getVerificationBase();
            const folio = await this.repo.allocateFolio(ctx.batch.createdAt, { isDemo: ctx.batch.isDemo });
            const token = randomBytes(32).toString("base64url");
            const verificationCode = generateCode();
            const pdf = await renderCertificate({
              template: ctx.template,
              participant: job.participantData,
              assets: ctx.assets,
              verificationUrl: publicVerificationUrl(base, token),
              folio,
              verificationCode,
              watermark: ctx.batch.isDemo,
              official: !ctx.batch.isDemo,
            });
            await this.repo.completeBatchJob(job, {
              pdf,
              token,
              folio,
              verificationCode,
              isDemo: ctx.batch.isDemo,
            });
          } catch (err) {
            await this.repo.failBatchJob(job, err?.message || "Error al generar certificado");
          } finally {
            clearInterval(heartbeat);
          }
          // Yield to event loop so HTTP stays responsive during 500/1000-row batches
          await new Promise((r) => setImmediate(r));
        }
      }
    } catch (err) {
      console.error("CertificateBatchWorker tick error:", err?.message || err);
    } finally {
      contextCache.clear();
      this.running = false;
      this.schedule(2500);
    }
  }

  async stop() {
    this.stopped = true;
    clearTimeout(this.timer);
    if (this.activeRunPromise) {
      await this.activeRunPromise.catch(() => {});
    }
  }
}
