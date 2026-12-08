import { createHmac, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";

const reviewTopics = {
  ambiguedad: "revisar_aclaracion", contexto_insuficiente: "revisar_seguimiento",
  sin_evidencia: "proponer_guia", skill_faltante: "revisar_skill",
  guia_incompleta: "completar_guia", recorrido_faltante: "revisar_recorrido",
};

export function improvementProposal({ scope, module, problem, rating }) {
  const type = rating === "negativa" ? "revisar_respuesta" : reviewTopics[problem];
  return type ? { scope, module, type, state: "revision_humana" } : null;
}

export class FeedbackService {
  constructor(pool) {
    this.pool = pool;
    this.signingKey = randomBytes(32);
  }

  signature(id, scope, principal) {
    const binding = principal?.id ?? "visitante";
    return createHmac("sha256", this.signingKey).update(id + ":" + scope + ":" + binding).digest("hex");
  }

  async record(data, principal) {
    const id = randomUUID();
    try {
      await this.pool.query(`
        INSERT INTO assistant_events.queries(id,scope,module_id,intent,status,skill_ids,source_ids,problem_category)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8)
      `, [id, data.scope, data.module, data.intent, data.status, data.skills, data.sources, data.problem]);
      return id + "." + this.signature(id, data.scope, principal);
    } catch {
      return null;
    }
  }

  async rate(ticket, scope, principal, rating) {
    const match = /^([a-f0-9-]{36})\.([a-f0-9]{64})$/.exec(ticket);
    if (!match) return false;
    const [, id, submitted] = match;
    if (!timingSafeEqual(Buffer.from(submitted, "hex"), Buffer.from(this.signature(id, scope, principal), "hex"))) return false;
    const result = await this.pool.query(`
      INSERT INTO assistant_events.feedback(event_id,rating)
      SELECT id,$3 FROM assistant_events.queries
      WHERE id=$1 AND scope=$2 AND created_at >= now() - interval '30 minutes'
      ON CONFLICT(event_id) DO NOTHING
    `, [id, scope, rating]);
    return result.rowCount === 1;
  }
}
