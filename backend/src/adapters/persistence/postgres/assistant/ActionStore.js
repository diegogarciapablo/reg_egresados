import { isDeepStrictEqual } from "node:util";

export class ActionStore {
  constructor(pool) {
    this.pool = pool;
  }

  async transaction(run) {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const result = await run(client);
      await client.query("COMMIT");
      return result;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  async audit({ actor, scope, agent, tool, confirmation, decision, status, resource, workflow, elapsed, errorCode }, client = this.pool) {
    await client.query(`
      INSERT INTO assistant_actions.events(actor,scope,agent,tool,confirmation,decision,status,resource,workflow_id,elapsed_ms,error_code)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
    [actor, scope, agent, tool, confirmation, decision, status, resource, workflow, elapsed, errorCode]);
  }

  async propose({ id, actor, binding, tool, resource, args, version = 0 }, event, existingClient) {
    const insert = async client => {
      await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [actor]);
      const { rows: [row] } = await client.query(`
        INSERT INTO assistant_actions.confirmations(id,actor,binding,tool,resource,base_version,args,expires_at,scope,agent,workflow_id)
        SELECT $1,$2,$3,$4,$5,$7,$6,now()+interval '5 minutes',$8,$9,$10
        WHERE (SELECT count(*) FROM assistant_actions.confirmations WHERE actor=$2 AND status IN ('pending','executing')
          AND expires_at>now()) < 8
          AND ($10::uuid IS NULL OR EXISTS (SELECT 1 FROM assistant_actions.workflow_runs w
            WHERE w.id=$10 AND w.actor=$2 AND w.binding=$3 AND NOT w.closed AND NOT w.paused))
        RETURNING expires_at`, [id, actor, binding, tool, resource, JSON.stringify(args), version, event.scope, event.agent, event.workflow]);
      if (row) await this.audit(event, client);
      return row?.expires_at;
    };
    return existingClient ? insert(existingClient) : this.transaction(insert);
  }

  async expire() {
    await this.pool.query(`
      WITH due AS (
        SELECT id FROM assistant_actions.confirmations
        WHERE status IN ('pending','executing') AND expires_at<=now()
        ORDER BY expires_at LIMIT 100 FOR UPDATE SKIP LOCKED
      ), expired AS (
        UPDATE assistant_actions.confirmations c SET status='expired',args=NULL
        FROM due WHERE c.id=due.id
        RETURNING c.actor,c.tool,c.id,c.resource,c.scope,c.agent,c.workflow_id
      )
      INSERT INTO assistant_actions.events(actor,scope,agent,tool,confirmation,decision,status,resource,workflow_id,error_code)
      SELECT actor,scope,agent,tool,id,'permitir','vencida',resource,workflow_id,'EXPIRED' FROM expired`);
    await this.pool.query(`UPDATE assistant_actions.workflow_runs SET memory=NULL,objective_key=NULL,memory_until=NULL,
      phase=CASE WHEN phase='preparando' THEN 'fallido' ELSE phase END
      WHERE memory_until<=now()`);
    await this.pool.query("DELETE FROM assistant_actions.farol_sessions WHERE expires<=now()");
  }

  async activeSessions() {
    const { rows } = await this.pool.query("SELECT digest,actor,expires FROM assistant_actions.farol_sessions WHERE expires>now()");
    return rows.map(row => [row.digest, { userId: row.actor, expires: row.expires.getTime() }]);
  }

  async changeSession(previous, next, binding) {
    return this.transaction(async client => {
      if (previous) await client.query("DELETE FROM assistant_actions.farol_sessions WHERE digest=$1", [previous]);
      if (previous || binding) await client.query(`UPDATE assistant_actions.workflow_runs SET memory=NULL,objective_key=NULL,memory_until=NULL,
        closed=true,paused=false,phase=CASE WHEN phase='preparando' THEN 'fallido' ELSE phase END
        WHERE (session_digest=$1 OR binding=$2) AND memory_until IS NOT NULL`, [previous, binding]);
      if (next) await client.query("INSERT INTO assistant_actions.farol_sessions(digest,actor,expires) VALUES($1,$2,to_timestamp($3/1000.0))",
        [next.digest, next.userId, next.expires]);
    });
  }

  async start(client, id, event) {
    await client.query("UPDATE assistant_actions.confirmations SET status='executing' WHERE id=$1", [id]);
    await this.audit(event, client);
  }

  async locked(id, actor, binding, run) {
    return this.transaction(async client => {
      const { rows: [owner] } = await client.query(`SELECT workflow_id FROM assistant_actions.confirmations
        WHERE id=$1 AND actor=$2 AND binding=$3`, [id, actor, binding]);
      if (owner?.workflow_id) await client.query(`SELECT id FROM assistant_actions.workflow_runs WHERE id=$1 FOR UPDATE`, [owner.workflow_id]);
      const { rows: [row] } = await client.query(`
        SELECT c.*,c.expires_at<=clock_timestamp() AS expired,w.paused AS workflow_paused,w.closed AS workflow_closed
        FROM assistant_actions.confirmations c LEFT JOIN assistant_actions.workflow_runs w ON w.id=c.workflow_id
        WHERE c.id=$1 AND c.actor=$2 AND c.binding=$3 FOR UPDATE OF c`, [id, actor, binding]);
      return run(row, client);
    });
  }

  async finish(client, id, status, result, event) {
    await client.query(`
      UPDATE assistant_actions.confirmations SET status=$2,result=$3,args=NULL WHERE id=$1
    `, [id, status, result && JSON.stringify(result)]);
    await this.audit(event, client);
  }

  async recent() {
    const { rows } = await this.pool.query(`
      SELECT date,scope,agent,tool,confirmation,decision,status,resource
      FROM assistant_actions.events ORDER BY date DESC LIMIT 25`);
    return rows;
  }

  async auditPage({ before = null, tool = null, scope = null, status = null }, limit = 25) {
    const { rows } = await this.pool.query(`
      SELECT id::text,date,agent,tool,scope,status,decision,confirmation,resource,workflow_id,elapsed_ms,error_code
      FROM assistant_actions.events
      WHERE ($1::bigint IS NULL OR id<$1) AND ($2::text IS NULL OR tool=$2)
        AND ($3::text IS NULL OR scope=$3) AND ($4::text IS NULL OR status=$4)
      ORDER BY id DESC LIMIT $5`, [before, tool, scope, status, limit + 1]);
    return { rows: rows.slice(0, limit), next: rows.length > limit ? rows[limit - 1].id : null };
  }

  async metrics() {
    const [events, pending, consumption, minutes, grouped, outcomes] = await Promise.all([
      this.pool.query("SELECT status,count(*)::int AS total FROM assistant_actions.events GROUP BY status"),
      this.pool.query("SELECT count(*)::int AS total FROM assistant_actions.confirmations WHERE status='pending' AND expires_at>now()"),
      this.pool.query(`
        SELECT day::text,model,bucket,requests::text,reserved_tokens::text,used_tokens::text,
          input_tokens::text,output_tokens::text,reserved_neurons::text,used_neurons::text FROM assistant_actions.budget
        WHERE bucket IN ('model','shared') ORDER BY day DESC,model LIMIT 80`),
      this.pool.query(`
        SELECT minute,model,bucket,requests::text,tokens::text FROM assistant_actions.minute_budget
        WHERE bucket IN ('model','shared') ORDER BY minute DESC,model LIMIT 50`),
      this.pool.query("SELECT agent,tool,status,count(*)::int AS total FROM assistant_actions.events GROUP BY agent,tool,status ORDER BY total DESC LIMIT 100"),
      this.pool.query("SELECT day::text,model,task,reason,total::text FROM assistant_actions.budget_outcomes ORDER BY day DESC,model,task,reason LIMIT 80"),
    ]);
    return { events: events.rows, pending: pending.rows[0].total, consumption: consumption.rows, minutes: minutes.rows,
      grouped: grouped.rows, outcomes: outcomes.rows };
  }

  async recordBudgetOutcome(model, task, reason) {
    await this.pool.query(`INSERT INTO assistant_actions.budget_outcomes AS outcomes(day,model,task,reason)
      VALUES ((now() AT TIME ZONE 'America/La_Paz')::date,$1,$2,$3)
      ON CONFLICT (day,model,task,reason) DO UPDATE SET total=outcomes.total+1`, [model, task, reason]);
  }

  async startWorkflow(id, context, manifest, key, memory) {
    return this.transaction(async client => {
      const actor = context.principal.id;
      await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [actor]);
      const { rows: [existing] } = await client.query(`SELECT id FROM assistant_actions.workflow_runs
        WHERE actor=$1 AND binding=$2 AND objective_key=$3 AND memory_until>now() AND NOT closed
        ORDER BY created_at DESC LIMIT 1`, [actor, context.binding, key]);
      if (existing) return existing.id;
      const { rowCount } = await client.query(`INSERT INTO assistant_actions.workflow_runs (id,actor,binding,manifest,objective_key,memory_until,session_digest,memory)
        SELECT $1,$2,$3,$4,$5,now()+interval '20 minutes',$6,$7 WHERE (SELECT count(*) FROM assistant_actions.workflow_runs
          WHERE actor=$2 AND binding=$3 AND memory_until>now() AND NOT closed)<12`, [id, actor, context.binding, manifest, key, context.sessionDigest ?? null, memory]);
      return rowCount ? id : null;
    });
  }

  async finishWorkflow(id, missing, failed, phase, memory) {
    await this.pool.query(`UPDATE assistant_actions.workflow_runs SET phase=$2,missing=$3,failed_steps=$4,memory=$5
      WHERE id=$1 AND memory_until>now() AND NOT closed`, [id, phase, missing, failed, memory]);
  }

  async withTask(id, context, run) {
    return this.transaction(async client => {
      const { rows: [task] } = await client.query(`SELECT id,manifest,memory,paused,closed FROM assistant_actions.workflow_runs
        WHERE id=$1 AND actor=$2 AND binding=$3 AND memory_until>now() FOR UPDATE`, [id, context.principal.id, context.binding]);
      return run(task, client);
    });
  }

  async replaceTaskStep(client, taskId, confirmation, context, renew) {
    const { rows: [op] } = await client.query(`UPDATE assistant_actions.confirmations SET status='cancelled',superseded=true,args=NULL
      WHERE id=$1 AND workflow_id=$2 AND (status='pending' OR ($3::boolean AND status IN ('expired','failed','cancelled')))
      RETURNING id,agent,tool,resource,scope`, [confirmation, taskId, renew]);
    if (op) await this.audit({ ...op, actor: context.principal.id, workflow: taskId, confirmation: op.id,
      status: "cancelada", decision: "permitir", errorCode: "SUPERSEDED" }, client);
    return Boolean(op);
  }

  async updateTask(client, task) {
    await client.query("UPDATE assistant_actions.workflow_runs SET memory=$2,paused=$3 WHERE id=$1",
      [task.id, task.memory, task.paused]);
  }

  async checkpointWorkflow(client, task, phase, failed) {
    const { rowCount } = await client.query(`UPDATE assistant_actions.workflow_runs SET memory=$2,phase=$3,failed_steps=$4,missing=0
      WHERE id=$1 AND memory_until>clock_timestamp() AND NOT closed`, [task.id, task.memory, phase, failed]);
    return rowCount === 1;
  }

  async workflows({ id = null, actor = null, binding = null } = {}) {
    const { rows } = await this.pool.query(`
      SELECT w.id,w.manifest,w.phase,w.missing,w.failed_steps,w.created_at,w.paused,w.closed,
        CASE WHEN $3::text IS NOT NULL AND w.memory_until>now() THEN w.memory END AS memory,
        coalesce(jsonb_agg(jsonb_build_object('confirmation',c.id,'tool',c.tool,
          'state',CASE WHEN expires_at<=now() AND status='pending' THEN 'expired' ELSE status END,
          'result',c.result) ORDER BY c.id) FILTER (WHERE c.id IS NOT NULL),'[]'::jsonb) AS operations
      FROM assistant_actions.workflow_runs w
      LEFT JOIN assistant_actions.confirmations c ON c.workflow_id=w.id AND NOT c.superseded
      WHERE ($1::uuid IS NULL OR w.id=$1) AND ($2::uuid IS NULL OR w.actor=$2)
        AND ($3::text IS NULL OR w.binding=$3)
      GROUP BY w.id ORDER BY w.created_at DESC LIMIT 30`, [id, actor, binding]);
    return rows;
  }

  async cancelWorkflow(id, actor, binding) {
    return this.transaction(async client => {
      const own = await client.query("SELECT 1 FROM assistant_actions.workflow_runs WHERE id=$1 AND actor=$2 AND binding=$3 FOR UPDATE",
        [id, actor, binding]);
      if (!own.rowCount) return false;
      await client.query("UPDATE assistant_actions.workflow_runs SET closed=true,paused=false WHERE id=$1", [id]);
      const { rows } = await client.query(`
        UPDATE assistant_actions.confirmations SET status='cancelled',args=NULL
        WHERE workflow_id=$1 AND status='pending' AND expires_at>now() RETURNING id,agent,tool,resource,scope`, [id]);
      for (const row of rows) await this.audit({ ...row, actor, workflow: id, confirmation: row.id,
        status: "cancelada", decision: "permitir" }, client);
      await this.audit({ actor, scope: "admin", agent: "orchestrator", workflow: id, tool: "workflow.cancel",
        status: "completada", decision: "permitir" }, client);
      return true;
    });
  }

  async institutionalDraft(id, actor) {
    const { rows: [row] } = await this.pool.query(
      "SELECT payload FROM assistant_actions.institutional_drafts WHERE id=$1 AND actor=$2", [id, actor]);
    return row;
  }

  async saveInstitutionalDraft(client, actor, proposal, base) {
    const args = [proposal.id, actor, proposal.category, proposal.revision, JSON.stringify(proposal), base];
    const query = base ? `
      UPDATE assistant_actions.institutional_drafts SET revision=$4,payload=$5,changed_at=now()
      WHERE id=$1 AND actor=$2 AND category=$3 AND revision=$6 RETURNING revision,payload
    ` : `
      INSERT INTO assistant_actions.institutional_drafts(id,actor,category,revision,payload)
      VALUES($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING RETURNING revision,payload
    `;
    let { rows: [saved] } = await client.query(query, base ? args : args.slice(0, 5));
    if (!saved && !base) ({ rows: [saved] } = await client.query(`SELECT revision,payload FROM assistant_actions.institutional_drafts
      WHERE id=$1 AND actor=$2 AND category=$3`, args.slice(0, 3)));
    return saved?.revision === proposal.revision && isDeepStrictEqual(saved.payload, JSON.parse(args[4]));
  }

  async lastCompleted(actor, binding, tools) {
    const { rows: [row] } = await this.pool.query(`
      SELECT result FROM assistant_actions.confirmations WHERE actor=$1 AND binding=$2
        AND tool=ANY($3::text[]) AND status='completed' ORDER BY expires_at DESC LIMIT 1`, [actor, binding, tools]);
    return row?.result ?? null;
  }

  async reserveBudget(model, tokens, buckets, shared) {
    const exhausted = {};
    try {
      return await this.transaction(async client => {
        let day;
        let window;
        const neurons = shared?.neurons ?? 0;
        const dimensions = buckets.map(([bucket, limits]) => [model, bucket, limits]);
        if (shared) dimensions.unshift(["provider/" + shared.provider, "shared", shared.limits]);
        for (const [key, bucket, { dailyRequests, dailyTokens, minuteRequests, minuteTokens, dailyNeurons }] of dimensions) {
          const { rows: [row] } = await client.query(`
            INSERT INTO assistant_actions.budget AS b(day,model,bucket,requests,reserved_tokens,reserved_neurons)
            SELECT (now() AT TIME ZONE 'America/La_Paz')::date,$1,$2,1,$3::bigint,$6::bigint
            WHERE $3::bigint <= $5::bigint AND ($7::bigint IS NULL OR $6::bigint <= $7::bigint)
            ON CONFLICT(day,model,bucket) DO UPDATE SET
              requests=b.requests+1,reserved_tokens=b.reserved_tokens+$3::bigint,
              reserved_neurons=b.reserved_neurons+$6::bigint
            WHERE b.requests<$4::bigint AND greatest(b.reserved_tokens,b.used_tokens)+$3::bigint<=$5::bigint
              AND ($7::bigint IS NULL OR greatest(b.reserved_neurons,b.used_neurons)+$6::bigint<=$7::bigint)
            RETURNING day::text`, [key, bucket, tokens, dailyRequests, dailyTokens, neurons, dailyNeurons ?? null]);
          if (!row) throw exhausted;
          day = row.day;
          if (minuteRequests || minuteTokens) {
            const minute = await client.query(`
              INSERT INTO assistant_actions.minute_budget AS b(minute,model,bucket,requests,tokens)
              SELECT date_trunc('minute',now()),$1,$2,1,$3::bigint WHERE $4::bigint IS NULL OR $3::bigint <= $4::bigint
              ON CONFLICT(minute,model,bucket) DO UPDATE SET requests=b.requests+1,tokens=b.tokens+$3::bigint
              WHERE ($5::bigint IS NULL OR b.requests < $5::bigint) AND ($4::bigint IS NULL OR b.tokens+$3::bigint <= $4::bigint)
              RETURNING minute::text`, [key, bucket, tokens, minuteTokens ?? null, minuteRequests ?? null]);
            if (!minute.rowCount) throw exhausted;
            window = minute.rows[0].minute;
          }
        }
        return { day, window, tokens, neurons, buckets: buckets.map(([bucket]) => bucket), sharedProvider: shared?.provider };
      });
    } catch (error) {
      if (error === exhausted) return null;
      throw error;
    }
  }

  async recordBudget(model, reservation, { input, output, neurons = 0 }) {
    if (![input, output].every(amount => Number.isSafeInteger(amount) && amount >= 0)) return;
    const total = input + output;
    const measuredNeurons = Number.isSafeInteger(neurons) && neurons >= 0 ? neurons : 0;
    const { day, window, buckets, sharedProvider } = reservation;
    const extraTokens = Math.max(0, total - (reservation.tokens ?? total));
    const extraNeurons = Math.max(0, measuredNeurons - (reservation.neurons ?? measuredNeurons));
    const providerKey = sharedProvider ? "provider/" + sharedProvider : null;
    await this.transaction(async client => {
      await client.query(`
        UPDATE assistant_actions.budget SET used_tokens=used_tokens+$1,used_neurons=used_neurons+$5,
          reserved_tokens=reserved_tokens+$7,reserved_neurons=reserved_neurons+$8,
          input_tokens=coalesce(input_tokens,0)+$9,output_tokens=coalesce(output_tokens,0)+$10
        WHERE day=$3 AND ((model=$2 AND bucket=ANY($4::text[])) OR (model=$6 AND bucket='shared'))
      `, [total, model, day, buckets, measuredNeurons, providerKey, extraTokens, extraNeurons, input, output]);
      if (window && extraTokens) await client.query(`
        UPDATE assistant_actions.minute_budget SET tokens=tokens+$1
        WHERE minute=$3 AND ((model=$2 AND bucket=ANY($4::text[])) OR (model=$5 AND bucket='shared'))
      `, [extraTokens, model, window, buckets, providerKey]);
    });
  }
}
