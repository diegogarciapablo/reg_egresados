import { randomUUID } from "node:crypto";
import { studioError, validLearningTransition } from "../../../../application/assistant/studioRules.js";

const columns = "scope,kind,object_id AS id,revision,payload,state,active,users_authorized,external_authorized,author,reviewer,changed_at";
const where = "scope=$1 AND kind=$2 AND object_id=$3";
const ref = ({ scope, kind, id, revision }) => [scope, kind, id, revision];
const rows = async (db, sql, args) => (await db.query(sql, args)).rows;
const editorialSignals = "(SELECT scope,module_id,category,total,latest FROM assistant_studio.signals UNION ALL " +
  "SELECT scope,split_part(object_id,':',1),'ruta_obsoleta',count(*),max(created_at) FROM assistant_studio.audit " +
  "WHERE action='ruta_obsoleta' AND created_at >= now() - interval '30 days' GROUP BY 1,2)";

export class StudioStore {
  constructor(pool) { this.pool = pool; }

  async transaction(action) {
    const db = await this.pool.connect();
    try {
      await db.query("BEGIN");
      await db.query("SELECT pg_advisory_xact_lock(hashtext('assistant_studio_editorial'))");
      const result = await action(db);
      await db.query("COMMIT");
      return result;
    } catch (error) {
      await db.query("ROLLBACK");
      throw error;
    } finally { db.release(); }
  }

  audit(db, actor, action, item) {
    return db.query("INSERT INTO assistant_studio.audit(id,actor,scope,action,object_id,revision) VALUES ($1,$2,$3,$4,$5,$6)",
      [randomUUID(), actor, item.scope, action, item.id, item.revision ?? null]);
  }

  async overview() {
    const [metrics, tokens, latest, versions] = await Promise.all([
      rows(this.pool, "SELECT * FROM assistant_studio.metrics ORDER BY scope"),
      rows(this.pool, "SELECT * FROM assistant_studio.tokens ORDER BY bucket"),
      rows(this.pool, "SELECT action,scope,object_id AS id,revision,created_at FROM assistant_studio.audit ORDER BY created_at DESC LIMIT 10"),
      rows(this.pool, "SELECT scope,kind,state,active,count(*)::int AS total FROM assistant_studio.versions GROUP BY 1,2,3,4"),
    ]);
    return { metrics, tokens, latest, versions };
  }

  auditIndex(actor, scope, stale) {
    return this.transaction(async db => {
      for (const missing of stale) {
        const id = missing.module + ":" + missing.id;
        const previous = await rows(db, "SELECT 1 FROM assistant_studio.audit WHERE scope=$1 AND object_id=$2 " +
          "AND action='ruta_obsoleta' AND created_at >= current_date LIMIT 1", [scope, id]);
        if (!previous.length) await this.audit(db, actor, "ruta_obsoleta", { scope, id });
      }
      await this.audit(db, actor, "reindexar", { scope, id: "indice" });
    });
  }

  list(scope, kind) {
    return rows(this.pool, "SELECT scope,kind,object_id AS id,revision,state,active,users_authorized,external_authorized,changed_at " +
      "FROM assistant_studio.versions WHERE scope=$1 AND kind=$2 AND payload->>'type' IS DISTINCT FROM 'farol_skill_package' " +
      "ORDER BY changed_at DESC,object_id LIMIT 250", [scope, kind]);
  }

  async get(input, db = this.pool) {
    const [row] = await rows(db, "SELECT " + columns + " FROM assistant_studio.versions WHERE " + where + " AND revision=$4", ref(input));
    if (!row) throw studioError(404, "Versión no disponible.");
    return row;
  }

  active(scope, db) {
    return rows(db, "SELECT scope,kind,object_id AS id,revision,payload FROM assistant_studio.versions " +
      "WHERE scope=$1 AND active ORDER BY kind,object_id", [scope]);
  }

  packageRows(scope, id = null, db = this.pool) {
    return rows(db, "SELECT " + columns + " FROM assistant_studio.versions WHERE scope=$1 AND kind='skill' " +
      "AND payload->>'type'='farol_skill_package' AND ($2::text IS NULL OR object_id=$2) ORDER BY revision DESC", [scope, id]);
  }

  async updatePackage(row, action, state, active, actor, db) {
    if (active) await db.query("UPDATE assistant_studio.versions SET active=false,changed_at=now() WHERE " + where +
      " AND active AND revision<>$4", ref(row));
    await db.query("UPDATE assistant_studio.versions SET state=$5,active=$6,reviewer=COALESCE($7,reviewer),changed_at=now() WHERE " +
      where + " AND revision=$4", [...ref(row), state, active, action === "skill_aprobar" ? actor : null]);
    await this.audit(db, actor, action, row);
    return this.get(row, db);
  }

  async createVersion(input, base, actor, db, validate, action, publish = false) {
    const [last] = await rows(db, "SELECT coalesce(max(revision),0) AS revision FROM assistant_studio.versions WHERE " + where,
      ref(input).slice(0, 3));
    if (base !== null && last.revision !== base) throw studioError(409, "Hay otra revisión. Actualiza antes de guardar.");
    const payload = await validate(input, db, action);
    const row = { ...input, revision: last.revision + 1 };
    if (publish) {
      await db.query("UPDATE assistant_studio.versions SET active=false,changed_at=now() WHERE " + where + " AND active",
        ref(row).slice(0, 3));
    }
    await db.query(`INSERT INTO assistant_studio.versions(scope,kind,object_id,revision,payload,author,state,active)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8)`,
      [...ref(row), payload, actor, publish ? "aprobado_local" : "borrador", publish]);
    await this.audit(db, actor, action, row);
    return this.get(row, db);
  }

  draft(input, actor, validate) {
    return this.transaction(db => this.createVersion(input, input.base, actor, db, validate, "guardar_borrador"));
  }

  publish(input, actor, validate) {
    return this.transaction(db => this.createVersion(input, input.base, actor, db, validate, "guardar_y_publicar", true));
  }

  transition(input, action, actor, validate) {
    return this.transaction(async db => {
      const row = await this.get(input, db);
      if (row.payload.type === "farol_skill_package") throw studioError(409, "Usa la revisión de paquetes locales.");
      if (action === "restaurar") return this.createVersion(row, null, actor, db, validate, action);
      const rule = {
        enviar: [row.state === "borrador" && row.author === actor, "revision", false],
        aprobar: [row.state === "revision" && row.author !== actor, "aprobado_local", false],
        activar: [row.state === "aprobado_local", "aprobado_local", true],
        retirar: [row.state !== "retirado", "retirado", false],
      }[action];
      if (!rule?.[0]) throw studioError(409, "La transición requiere el estado y el responsable correspondientes.");
      if (action === "aprobar" && row.kind !== "preferencias") {
        const [verified] = await rows(db, "SELECT id FROM assistant_studio.runs WHERE candidate=$1::jsonb " +
          "AND checks <> '{}'::jsonb AND NOT EXISTS (SELECT 1 FROM jsonb_each(checks) WHERE value <> 'true'::jsonb) LIMIT 1",
        [JSON.stringify({ scope: row.scope, kind: row.kind, id: row.id, revision: row.revision })]);
        if (!verified) throw studioError(409, "Evalúa esta revisión con un caso sintético guardado antes de aprobarla.");
      }
      await validate(row, db, action);
      if (row.active && action === "activar") return row;
      if (action === "activar") await db.query("UPDATE assistant_studio.versions SET active=false,changed_at=now() WHERE " + where +
        " AND active", ref(input).slice(0, 3));
      await db.query("UPDATE assistant_studio.versions SET state=$5,active=$6,reviewer=COALESCE($7,reviewer),changed_at=now() WHERE " +
        where + " AND revision=$4", [...ref(input), rule[1], rule[2], action === "aprobar" ? actor : null]);
      await this.audit(db, actor, action, row);
      return this.get(row, db);
    });
  }

  listCases(scope) {
    return rows(this.pool, "SELECT c.id,c.module_id AS module,c.question,c.expectations AS expected,c.created_at," +
      "r.requested_mode,r.actual_mode,r.checks,r.elapsed_ms FROM assistant_studio.cases c LEFT JOIN LATERAL " +
      "(SELECT * FROM assistant_studio.runs WHERE case_id=c.id ORDER BY created_at DESC LIMIT 1) r ON true " +
      "WHERE c.scope=$1 ORDER BY c.created_at DESC LIMIT 120", [scope]);
  }

  latestRuns() {
    return rows(this.pool, "SELECT created_at,actual_mode,candidate,checks,elapsed_ms,estimated_tokens " +
      "FROM assistant_studio.runs ORDER BY created_at DESC LIMIT 12");
  }

  saveCase(item, actor) {
    return this.transaction(async db => {
      const id = randomUUID();
      await db.query("INSERT INTO assistant_studio.cases(id,scope,module_id,question,expectations,author) VALUES($1,$2,$3,$4,$5,$6)",
        [id, item.scope, item.module, item.question, item.expected, actor]);
      await this.audit(db, actor, "crear_caso", { scope: item.scope, id });
      return id;
    });
  }

  async readCase(id, scope) {
    const [item] = await rows(this.pool, "SELECT id,scope,module_id AS module,question,expectations AS expected " +
      "FROM assistant_studio.cases WHERE id=$1 AND scope=$2", [id, scope]);
    if (!item) throw studioError(404, "Caso sintético no disponible.");
    return item;
  }

  saveRun(item, mode, metrics, actor, candidate) {
    return this.transaction(async db => {
      const id = randomUUID();
      await db.query("INSERT INTO assistant_studio.runs(id,case_id,requested_mode,actual_mode,checks,candidate,elapsed_ms,estimated_tokens,actor) " +
        "VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)", [id, item.id, mode, metrics.mode, metrics.checks, candidate, metrics.ms, metrics.tokens, actor]);
      await this.audit(db, actor, "evaluar_caso", { scope: item.scope, id: item.id });
      return id;
    });
  }

  learning(scope) {
    return rows(this.pool, "SELECT coalesce(s.module_id,l.module_id) AS module,coalesce(s.category,l.category) AS category," +
      "coalesce(s.total,0) AS total,s.latest,coalesce(l.state,'detectado') AS state,l.candidate,l.run_id " +
      "FROM " + editorialSignals + " s FULL JOIN assistant_studio.learning l USING(scope,module_id,category) " +
      "WHERE coalesce(s.scope,l.scope)=$1 ORDER BY coalesce(l.changed_at,s.latest) DESC LIMIT 160", [scope]);
  }

  changeLearning(item, actor) {
    return this.transaction(async db => {
      const args = [item.scope, item.module, item.category];
      const identity = "scope=$1 AND module_id=$2 AND category=$3";
      const [previous] = await rows(db, "SELECT state,candidate,run_id FROM assistant_studio.learning WHERE " + identity, args);
      if (!previous && !(await rows(db, "SELECT 1 FROM " + editorialSignals + " s WHERE " + identity, args)).length) {
        throw studioError(404, "Señal no disponible.");
      }
      if (!validLearningTransition(previous?.state ?? "detectado", item.state)) throw studioError(409, "Transición de aprendizaje inválida.");
      const candidate = item.candidate ?? previous?.candidate ?? null;
      const runId = item.runId ?? previous?.run_id ?? null;
      if (candidate && (candidate.scope !== item.scope || candidate.kind === "preferencias")) {
        throw studioError(400, "La propuesta debe vincular una versión de su ámbito.");
      }
      const linked = candidate ? await this.get(candidate, db) : null;
      if (["pendiente_aprobacion", "aprobado", "resuelto"].includes(item.state) && !linked) {
        throw studioError(409, "Vincula primero el borrador o la versión.");
      }
      if (["aprobado", "resuelto"].includes(item.state) && linked.state !== "aprobado_local") {
        throw studioError(409, "La versión vinculada requiere aprobación editorial.");
      }
      if (item.state === "resuelto") {
        const [run] = await rows(db, "SELECT r.checks,r.candidate,r.created_at,c.scope,c.module_id " +
          "FROM assistant_studio.runs r JOIN assistant_studio.cases c ON c.id=r.case_id WHERE r.id=$1", [runId]);
        const sameVersion = run?.candidate && ref(run.candidate).every((value, index) => value === ref(candidate)[index]);
        if (!linked.active || !run || run.scope !== item.scope || run.module_id !== item.module ||
            !sameVersion || run.created_at < linked.changed_at || !Object.values(run.checks).length || !Object.values(run.checks).every(Boolean)) {
          throw studioError(409, "Se requiere una reevaluación aprobada de la versión activa.");
        }
      }
      await db.query("INSERT INTO assistant_studio.learning(scope,module_id,category,state,candidate,run_id) " +
        "VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(scope,module_id,category) DO UPDATE SET state=EXCLUDED.state," +
        "candidate=EXCLUDED.candidate,run_id=EXCLUDED.run_id,changed_at=now()", [...args, item.state, candidate, runId]);
      await this.audit(db, actor, "aprendizaje_" + item.state, { scope: item.scope, id: item.module + "." + item.category });
      return { state: item.state };
    });
  }
}
