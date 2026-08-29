import { Pool, type PoolClient } from "pg";
import { facets, hostDetail, summarize } from "./summary.js";
import {
  type ForensicEventReceipt,
  type HostDetail,
  type HostSummary,
  InactiveRun,
  type InvestigationResponse,
  type Observation,
  type ObservationReceipt,
  type ProcessStartEvent,
  type ProcessStartItem,
  type ProcessWindowResponse,
  type ProducerStatus,
  type RevisionEvent,
  type RunReceipt,
  type RunRequest,
  StaleRun,
  type Store,
  StoreConflict,
} from "./types.js";

type Queryable = Pick<PoolClient, "query">;

export class PostgresStore implements Store {
  private readonly pool: Pool;

  constructor(
    databaseUrl: string,
    private readonly staleAfterSeconds = 86_400,
  ) {
    this.pool = new Pool({
      connectionString: databaseUrl,
      max: 20,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
    });
  }

  async ready(): Promise<boolean> {
    try {
      await this.pool.query("SELECT 1");
      return true;
    } catch {
      return false;
    }
  }

  async producerStatus(): Promise<ProducerStatus> {
    const result = await this.pool.query<{ collection_run_id: string }>(
      "SELECT collection_run_id FROM collection_runs WHERE is_active",
    );
    return {
      status: "ready",
      service: "hosthunter-visualizer",
      api_version: "1.0.0",
      collection_run_schema_version: "1.0.0",
      host_observation_schema_version: "1.0.0",
      process_event_schema_version: "1.0.0",
      active_collection_run_id: result.rows[0]?.collection_run_id ?? null,
    };
  }

  private async transaction<T>(callback: (client: PoolClient) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const result = await callback(client);
      await client.query("COMMIT");
      return result;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  async activateRun(request: RunRequest, rawBody: Buffer, digest: string): Promise<RunReceipt> {
    return this.transaction(async (client) => {
      await client.query("SELECT pg_advisory_xact_lock(748191712)");
      const existing = await client.query<{
        request_sha256: string;
        activated_at: Date;
        pruned_run_count: number;
      }>(
        "SELECT request_sha256, activated_at, pruned_run_count FROM collection_runs WHERE collection_run_id=$1",
        [request.collection_run_id],
      );
      if (existing.rowCount) {
        const row = existing.rows[0]!;
        if (row.request_sha256 !== digest)
          throw new StoreConflict("collection run ID has different immutable bytes");
        return {
          status: "replayed",
          collection_run_id: request.collection_run_id,
          content_sha256: digest,
          activated_at: row.activated_at.toISOString(),
          pruned_run_count: row.pruned_run_count,
        };
      }

      const receipt = await client.query<{ request_sha256: string }>(
        "SELECT request_sha256 FROM collection_run_receipts WHERE collection_run_id=$1",
        [request.collection_run_id],
      );
      if (receipt.rowCount) {
        if (receipt.rows[0]!.request_sha256 !== digest)
          throw new StoreConflict("collection run ID has different immutable bytes");
        throw new StaleRun("a pruned collection run cannot be reactivated");
      }
      const active = await client.query<{ started_at: Date }>(
        "SELECT started_at FROM collection_runs WHERE is_active",
      );
      if (
        active.rows[0] &&
        new Date(request.started_at).getTime() <= active.rows[0].started_at.getTime()
      ) {
        throw new StaleRun("collection run started_at does not advance the active run");
      }

      const count = await client.query<{ count: string }>(
        "SELECT count(*)::text AS count FROM collection_runs",
      );
      const pruned = Number(count.rows[0]?.count ?? 0);
      await client.query("UPDATE collection_runs SET is_active=false WHERE is_active");
      const inserted = await client.query<{ activated_at: Date }>(
        `INSERT INTO collection_runs(collection_run_id,request_sha256,request_body,started_at,producer_name,producer_version,pruned_run_count,is_active)
         VALUES($1,$2,$3,$4,$5,$6,$7,true) RETURNING activated_at`,
        [
          request.collection_run_id,
          digest,
          rawBody,
          request.started_at,
          request.producer.name,
          request.producer.version,
          pruned,
        ],
      );
      await client.query(
        "INSERT INTO collection_run_receipts(collection_run_id,request_sha256,started_at,activated_at,pruned_run_count) VALUES($1,$2,$3,$4,$5)",
        [
          request.collection_run_id,
          digest,
          request.started_at,
          inserted.rows[0]!.activated_at,
          pruned,
        ],
      );
      await client.query("DELETE FROM revision_events WHERE collection_run_id <> $1", [
        request.collection_run_id,
      ]);
      await client.query("DELETE FROM collection_runs WHERE collection_run_id <> $1", [
        request.collection_run_id,
      ]);
      await client.query(
        "INSERT INTO revision_events(collection_run_id,kind) VALUES($1,'run-activated')",
        [request.collection_run_id],
      );
      return {
        status: "activated",
        collection_run_id: request.collection_run_id,
        content_sha256: digest,
        activated_at: inserted.rows[0]!.activated_at.toISOString(),
        pruned_run_count: pruned,
      };
    });
  }

  async ingestObservation(
    observation: Observation,
    rawBody: Buffer,
    digest: string,
  ): Promise<ObservationReceipt> {
    return this.transaction(async (client) => {
      const runId = observation.hosthunter.collection_run.id;
      await client.query("SELECT pg_advisory_xact_lock(748191712)");
      const active = await client.query(
        "SELECT 1 FROM collection_runs WHERE collection_run_id=$1 AND is_active",
        [runId],
      );
      if (!active.rowCount)
        throw new InactiveRun("collection run must be activated before observations are accepted");
      const existing = await client.query<{
        request_sha256: string;
        endpoint_id: string;
        received_at: Date;
      }>("SELECT request_sha256,endpoint_id,received_at FROM host_observations WHERE event_id=$1", [
        observation.event.id,
      ]);
      if (existing.rowCount) {
        const row = existing.rows[0]!;
        if (row.request_sha256 !== digest)
          throw new StoreConflict("event ID has different immutable bytes");
        return {
          status: "replayed",
          collection_run_id: runId,
          event_id: observation.event.id,
          host_id: row.endpoint_id,
          content_sha256: digest,
          received_at: row.received_at.toISOString(),
        };
      }
      const inserted = await client.query<{ received_at: Date }>(
        `INSERT INTO host_observations(event_id,collection_run_id,endpoint_id,request_sha256,request_body,observation,observed_at,collection_status)
         VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING received_at`,
        [
          observation.event.id,
          runId,
          observation.host.id,
          digest,
          rawBody,
          observation,
          observation["@timestamp"],
          observation.hosthunter.collection.status,
        ],
      );
      await client.query(
        `INSERT INTO host_projections(collection_run_id,endpoint_id,latest_event_id,latest_observation,latest_observed_at,collection_status,last_usable_event_id,last_usable_observation,last_usable_observed_at)
         VALUES($1,$2,$3,$4,$5,$6,CASE WHEN $6 IN ('complete','partial') THEN $3::uuid END,CASE WHEN $6 IN ('complete','partial') THEN $4::jsonb END,CASE WHEN $6 IN ('complete','partial') THEN $5::timestamptz END)
         ON CONFLICT(collection_run_id,endpoint_id) DO UPDATE SET
           latest_event_id=excluded.latest_event_id, latest_observation=excluded.latest_observation,
           latest_observed_at=excluded.latest_observed_at, collection_status=excluded.collection_status,
           last_usable_event_id=COALESCE(excluded.last_usable_event_id,host_projections.last_usable_event_id),
           last_usable_observation=COALESCE(excluded.last_usable_observation,host_projections.last_usable_observation),
           last_usable_observed_at=COALESCE(excluded.last_usable_observed_at,host_projections.last_usable_observed_at)
         WHERE excluded.latest_observed_at >= host_projections.latest_observed_at`,
        [
          runId,
          observation.host.id,
          observation.event.id,
          observation,
          observation["@timestamp"],
          observation.hosthunter.collection.status,
        ],
      );
      await client.query(
        "INSERT INTO revision_events(collection_run_id,kind,endpoint_id) VALUES($1,'host-observation',$2)",
        [runId, observation.host.id],
      );
      return {
        status: "created",
        collection_run_id: runId,
        event_id: observation.event.id,
        host_id: observation.host.id,
        content_sha256: digest,
        received_at: inserted.rows[0]!.received_at.toISOString(),
      };
    });
  }

  async ingestForensicEvent(
    event: ProcessStartEvent,
    rawBody: Buffer,
    digest: string,
  ): Promise<ForensicEventReceipt> {
    return this.transaction(async (client) => {
      const runId = event.hosthunter.collection_run.id;
      await client.query("SELECT pg_advisory_xact_lock(748191712)");
      const active = await client.query(
        "SELECT 1 FROM collection_runs WHERE collection_run_id=$1 AND is_active",
        [runId],
      );
      if (!active.rowCount) throw new InactiveRun("collection run is not active");
      const existing = await client.query<{
        request_sha256: string;
        endpoint_id: string;
        received_at: Date;
        processing_state: ForensicEventReceipt["processing_state"];
      }>(
        "SELECT request_sha256,endpoint_id,received_at,processing_state FROM forensic_events WHERE event_id=$1",
        [event.event.id],
      );
      if (existing.rowCount) {
        const row = existing.rows[0]!;
        if (row.request_sha256 !== digest)
          throw new StoreConflict("event ID has different immutable bytes");
        return {
          status: "replayed",
          collection_run_id: runId,
          event_id: event.event.id,
          host_id: row.endpoint_id,
          event_type: "process.start",
          schema_version: "1.0.0",
          processing_state: row.processing_state,
          content_sha256: digest,
          received_at: row.received_at.toISOString(),
        };
      }
      let inserted: { received_at: Date };
      try {
        const result = await client.query<{ received_at: Date }>(
          `INSERT INTO forensic_events(event_id,collection_run_id,endpoint_id,event_type,schema_version,occurred_at,source_provider,source_channel,source_event_code,source_event_version,source_record_id,request_sha256,request_body,document)
           VALUES($1,$2,$3,'process.start','1.0.0',$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING received_at`,
          [
            event.event.id,
            runId,
            event.host.id,
            event["@timestamp"],
            event.hosthunter.source.provider,
            event.hosthunter.source.channel,
            event.hosthunter.source.event_code,
            event.hosthunter.source.event_version,
            event.hosthunter.source.record_id,
            digest,
            rawBody,
            event,
          ],
        );
        inserted = result.rows[0]!;
      } catch (error) {
        if ((error as { code?: string }).code === "23505")
          throw new StoreConflict("source event already has a different identity");
        throw error;
      }
      await client.query(
        "INSERT INTO revision_events(collection_run_id,kind,endpoint_id) VALUES($1,'forensic-event',$2)",
        [runId, event.host.id],
      );
      return {
        status: "created",
        collection_run_id: runId,
        event_id: event.event.id,
        host_id: event.host.id,
        event_type: "process.start",
        schema_version: "1.0.0",
        processing_state: "pending",
        content_sha256: digest,
        received_at: inserted.received_at.toISOString(),
      };
    });
  }

  async processPendingEvents(limit = 100): Promise<number> {
    await this.pool.query(
      `UPDATE forensic_events
       SET processing_state='retryable_failure',processing_error_code='worker_interrupted',next_attempt_at=now()
       WHERE processing_state='processing' AND next_attempt_at<=now()`,
    );
    const selected = await this.pool.query<{ event_id: string; document: ProcessStartEvent }>(
      `UPDATE forensic_events SET processing_state='processing',processing_attempts=processing_attempts+1,next_attempt_at=now()+interval '5 minutes'
       WHERE event_id IN (SELECT event_id FROM forensic_events WHERE event_type='process.start' AND processing_state IN ('pending','retryable_failure') AND next_attempt_at<=now() ORDER BY received_at FOR UPDATE SKIP LOCKED LIMIT $1)
       RETURNING event_id,document`,
      [Math.max(1, Math.min(limit, 1000))],
    );
    let completed = 0;
    for (const row of selected.rows) {
      const event = row.document;
      try {
        await this.transaction(async (client) => {
          const candidates = await client.query<{ event_id: string; occurred_at: Date }>(
            `SELECT event_id,occurred_at FROM process_start_projections WHERE collection_run_id=$1 AND endpoint_id=$2 AND pid=$3 AND occurred_at<=$4 ORDER BY occurred_at DESC,event_id LIMIT 2`,
            [
              event.hosthunter.collection_run.id,
              event.host.id,
              event.process.parent.pid,
              event["@timestamp"],
            ],
          );
          const parent = candidates.rows[0];
          const ambiguous =
            parent &&
            candidates.rows[1] &&
            parent.occurred_at.getTime() === candidates.rows[1].occurred_at.getTime();
          const parentEventId = parent && !ambiguous ? parent.event_id : null;
          await client.query(
            `INSERT INTO process_start_projections(event_id,collection_run_id,endpoint_id,process_instance_id,pid,name,executable,command_line,token_elevation,integrity_level,parent_pid,parent_event_id,correlation_quality,occurred_at,evidence)
             VALUES($1,$2,$3,$1,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
             ON CONFLICT(event_id) DO NOTHING`,
            [
              event.event.id,
              event.hosthunter.collection_run.id,
              event.host.id,
              event.process.pid,
              event.process.name,
              event.process.executable,
              event.process.command_line ?? null,
              event.process.token_elevation,
              event.process.integrity_level ?? null,
              event.process.parent.pid,
              parentEventId,
              parentEventId ? "derived" : "unresolved",
              event["@timestamp"],
              event,
            ],
          );
          await client.query(
            "UPDATE forensic_events SET processing_state='completed',processing_error_code=NULL WHERE event_id=$1",
            [event.event.id],
          );
          await client.query(
            "INSERT INTO revision_events(collection_run_id,kind,endpoint_id) VALUES($1,'process-projection',$2)",
            [event.hosthunter.collection_run.id, event.host.id],
          );
        });
        completed += 1;
      } catch {
        await this.pool.query(
          "UPDATE forensic_events SET processing_state=CASE WHEN processing_attempts>=5 THEN 'terminal_failure' ELSE 'retryable_failure' END,processing_error_code='projection_failed',next_attempt_at=now()+interval '5 seconds' WHERE event_id=$1",
          [row.event_id],
        );
      }
    }
    return completed;
  }

  async processWindow(
    endpointId: string,
    options: { limit: number; search?: string; from?: string; to?: string },
  ): Promise<ProcessWindowResponse> {
    const limit = Math.max(1, Math.min(options.limit, 500));
    const result = await this.pool.query<{
      event_id: string;
      process_instance_id: string;
      pid: string;
      name: string;
      executable: string;
      command_line: string | null;
      token_elevation: string;
      integrity_level: string | null;
      parent_pid: string;
      parent_event_id: string | null;
      correlation_quality: "derived" | "unresolved";
      occurred_at: Date;
      evidence: Record<string, unknown>;
    }>(
      `SELECT p.event_id,p.process_instance_id,p.pid::text,p.name,p.executable,p.command_line,p.token_elevation,p.integrity_level,p.parent_pid::text,p.parent_event_id,p.correlation_quality,p.occurred_at,p.evidence
       FROM process_start_projections p JOIN collection_runs r USING(collection_run_id)
       WHERE r.is_active AND p.endpoint_id=$1
         AND ($2::text IS NULL OR p.name ILIKE '%'||$2||'%' OR p.executable ILIKE '%'||$2||'%' OR COALESCE(p.command_line,'') ILIKE '%'||$2||'%')
         AND ($3::timestamptz IS NULL OR p.occurred_at >= $3) AND ($4::timestamptz IS NULL OR p.occurred_at <= $4)
       ORDER BY p.occurred_at DESC,p.event_id LIMIT $5`,
      [endpointId, options.search ?? null, options.from ?? null, options.to ?? null, limit + 1],
    );
    const rows = result.rows.slice(0, limit);
    const processing = await this.pool.query<{
      pending: string;
      retrying: string;
      failed: string;
    }>(
      `SELECT
         count(*) FILTER (WHERE f.processing_state IN ('pending','processing'))::text AS pending,
         count(*) FILTER (WHERE f.processing_state='retryable_failure')::text AS retrying,
         count(*) FILTER (WHERE f.processing_state='terminal_failure')::text AS failed
       FROM forensic_events f JOIN collection_runs r USING(collection_run_id)
       WHERE r.is_active AND f.endpoint_id=$1 AND f.event_type='process.start'`,
      [endpointId],
    );
    const failures = await this.pool.query<{
      event_id: string;
      processing_error_code: string | null;
      document: Record<string, unknown>;
    }>(
      `SELECT f.event_id,f.processing_error_code,f.document
       FROM forensic_events f JOIN collection_runs r USING(collection_run_id)
       WHERE r.is_active AND f.endpoint_id=$1 AND f.event_type='process.start'
         AND f.processing_state='terminal_failure'
       ORDER BY f.received_at DESC LIMIT 25`,
      [endpointId],
    );
    const items: ProcessStartItem[] = rows.map((row) => ({
      event_id: row.event_id,
      process_instance_id: row.process_instance_id,
      pid: Number(row.pid),
      name: row.name,
      executable: row.executable,
      ...(row.command_line !== null ? { command_line: row.command_line } : {}),
      token_elevation: row.token_elevation,
      ...(row.integrity_level !== null ? { integrity_level: row.integrity_level } : {}),
      parent_pid: Number(row.parent_pid),
      ...(row.parent_event_id ? { parent_event_id: row.parent_event_id } : {}),
      correlation_quality: row.correlation_quality,
      occurred_at: row.occurred_at.toISOString(),
      processing_state: "completed",
      evidence: row.evidence,
    }));
    const counts = processing.rows[0] ?? { pending: "0", retrying: "0", failed: "0" };
    return {
      endpoint_id: endpointId,
      items,
      limit,
      has_more: result.rows.length > limit,
      processing: {
        pending: Number(counts.pending),
        retrying: Number(counts.retrying),
        failed: Number(counts.failed),
        failures: failures.rows.map((failure) => ({
          event_id: failure.event_id,
          error_code: failure.processing_error_code ?? "projection_failed",
          evidence: failure.document,
        })),
      },
    };
  }

  async createSession(tokenHash: string, expiresAt: Date): Promise<void> {
    await this.pool.query("DELETE FROM operator_sessions WHERE expires_at <= now()");
    await this.pool.query("INSERT INTO operator_sessions(token_hash,expires_at) VALUES($1,$2)", [
      tokenHash,
      expiresAt,
    ]);
  }
  async sessionExists(tokenHash: string): Promise<boolean> {
    const result = await this.pool.query(
      "SELECT 1 FROM operator_sessions WHERE token_hash=$1 AND expires_at > now()",
      [tokenHash],
    );
    return Boolean(result.rowCount);
  }
  async deleteSession(tokenHash: string): Promise<void> {
    await this.pool.query("DELETE FROM operator_sessions WHERE token_hash=$1", [tokenHash]);
  }

  private async activeRun(
    queryable: Queryable = this.pool,
  ): Promise<null | { collection_run_id: string; started_at: Date; revision: string }> {
    const result = await queryable.query<{
      collection_run_id: string;
      started_at: Date;
      revision: string;
    }>(
      `SELECT r.collection_run_id,r.started_at,COALESCE(max(e.revision),0)::text AS revision
       FROM collection_runs r LEFT JOIN revision_events e USING(collection_run_id)
       WHERE r.is_active GROUP BY r.collection_run_id,r.started_at`,
    );
    return result.rows[0] ?? null;
  }

  async investigation(): Promise<InvestigationResponse> {
    const run = await this.activeRun();
    if (!run)
      return { run: null, hosts: [], facets: { memberships: [], os_families: [], statuses: [] } };
    const projections = await this.pool.query<{
      latest_observation: Observation;
      last_usable_observation: Observation | null;
      latest_observed_at: Date;
      collection_status: Observation["hosthunter"]["collection"]["status"];
    }>(
      "SELECT latest_observation,last_usable_observation,latest_observed_at,collection_status FROM host_projections WHERE collection_run_id=$1 ORDER BY endpoint_id",
      [run.collection_run_id],
    );
    const now = new Date();
    const hosts: HostSummary[] = projections.rows.map((row) =>
      summarize(
        row.last_usable_observation ?? row.latest_observation,
        now,
        this.staleAfterSeconds,
        { status: row.collection_status, observedAt: row.latest_observed_at.toISOString() },
      ),
    );
    return {
      run: {
        collection_run_id: run.collection_run_id,
        started_at: run.started_at.toISOString(),
        revision: Number(run.revision),
      },
      hosts,
      facets: facets(hosts),
    };
  }

  async hostDetail(endpointId: string): Promise<HostDetail | null> {
    const result = await this.pool.query<{
      latest_observation: Observation;
      last_usable_observation: Observation | null;
      latest_observed_at: Date;
      collection_status: Observation["hosthunter"]["collection"]["status"];
    }>(
      `SELECT p.latest_observation,p.last_usable_observation,p.latest_observed_at,p.collection_status FROM host_projections p JOIN collection_runs r USING(collection_run_id)
       WHERE r.is_active AND p.endpoint_id=$1`,
      [endpointId],
    );
    const row = result.rows[0];
    return row
      ? hostDetail(
          row.last_usable_observation ?? row.latest_observation,
          new Date(),
          this.staleAfterSeconds,
          { status: row.collection_status, observedAt: row.latest_observed_at.toISOString() },
        )
      : null;
  }

  async revisionEvents(afterRevision: number): Promise<RevisionEvent[]> {
    const run = await this.activeRun();
    if (!run) return [];
    const result = await this.pool.query<{
      revision: string;
      collection_run_id: string;
      kind: RevisionEvent["kind"];
      endpoint_id: string | null;
    }>(
      "SELECT revision::text,collection_run_id,kind,endpoint_id FROM revision_events WHERE collection_run_id=$1 AND revision>$2 ORDER BY revision LIMIT 100",
      [run.collection_run_id, afterRevision],
    );
    return result.rows.map((row) => ({
      revision: Number(row.revision),
      collection_run_id: row.collection_run_id,
      kind: row.kind,
      ...(row.endpoint_id ? { endpoint_id: row.endpoint_id } : {}),
    }));
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}
