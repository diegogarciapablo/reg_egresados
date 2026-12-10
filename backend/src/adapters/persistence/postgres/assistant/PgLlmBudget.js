export class PgLlmBudget {
  constructor(pool, bucket) { this.pool = pool; this.bucket = bucket; }

  async reserve(tokens, settings) {
    const result = await this.pool.query(`
      INSERT INTO assistant_events.llm_budget AS b(day,bucket,requests,reserved_tokens)
      SELECT (CURRENT_TIMESTAMP AT TIME ZONE 'America/La_Paz')::date,$4::text,1,$1::integer
      WHERE $1::integer <= $3::integer AND $2::integer >= 1
      ON CONFLICT(day,bucket) DO UPDATE SET requests=b.requests+1,reserved_tokens=b.reserved_tokens+$1::integer
      WHERE b.requests < $2::integer AND b.reserved_tokens + $1::integer <= $3::integer
      RETURNING day::text
    `, [tokens, settings.dailyRequests, settings.dailyTokens, this.bucket]);
    return result.rows[0]?.day ?? null;
  }

  async record(day, usage) {
    if (!usage) return;
    await this.pool.query(`
      UPDATE assistant_events.llm_budget SET input_tokens=input_tokens+$2,output_tokens=output_tokens+$3 WHERE day=$1 AND bucket=$4
    `, [day, usage.input, usage.output, this.bucket]);
  }
}
