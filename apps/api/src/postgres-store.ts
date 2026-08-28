import { Pool, type PoolClient } from "pg";
import { facets, hostDetail, summarize } from "./summary.js";
import {
  type HostDetail,
  type HostSummary,
  InactiveRun,
  type InvestigationResponse,
  type Observation,
  type ObservationReceipt,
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
