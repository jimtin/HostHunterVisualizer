export type JsonObject = Record<string, unknown>;

export interface HostSummary {
  endpoint_id: string;
  hostname?: string;
  fqdn?: string;
  membership: {
    type: "domain" | "workgroup" | "none" | "unknown";
    name?: string;
    directory_role?: string;
  };
  os: {
    type?: string;
    family?: string;
    name?: string;
    full?: string;
    version?: string;
    edition?: string;
    build?: string;
  };
  collection_status: "complete" | "partial" | "unavailable" | "failed";
  observed_at: string;
  freshness: "current" | "stale";
}
export interface HostDetail {
  summary: HostSummary;
  observation: Record<string, unknown>;
}
export interface InvestigationResponse {
  run: null | { collection_run_id: string; started_at: string; revision: number };
  hosts: HostSummary[];
  facets: { memberships: string[]; os_families: string[]; statuses: string[] };
}
export interface RevisionEvent {
  revision: number;
  collection_run_id: string;
  kind: "run-activated" | "host-observation";
  endpoint_id?: string;
}

export interface RunRequest {
  schema_version: "1.0.0";
  collection_run_id: string;
  started_at: string;
  producer: { name: "HostHunter"; version: string };
}

export interface Observation extends JsonObject {
  "@timestamp": string;
  event: { id: string; action: string };
  host: { id: string; hostname?: string; name?: string; domain?: string; os?: JsonObject };
  hosthunter: {
    collection_run: { id: string };
    collection: { status: "complete" | "partial" | "unavailable" | "failed" };
    membership: {
      type: "domain" | "workgroup" | "none" | "unknown";
      name?: string;
      directory_role?: string;
    };
    os?: JsonObject;
  };
}

export interface RunReceipt {
  status: "activated" | "replayed";
  collection_run_id: string;
  content_sha256: string;
  activated_at: string;
  pruned_run_count: number;
}

export interface ObservationReceipt {
  status: "created" | "replayed";
  collection_run_id: string;
  event_id: string;
  host_id: string;
  content_sha256: string;
  received_at: string;
}

export class StoreConflict extends Error {}
export class InactiveRun extends Error {}
export class StaleRun extends Error {}

export interface Store {
  ready(): Promise<boolean>;
  activateRun(request: RunRequest, rawBody: Buffer, digest: string): Promise<RunReceipt>;
  ingestObservation(
    observation: Observation,
    rawBody: Buffer,
    digest: string,
  ): Promise<ObservationReceipt>;
  createSession(tokenHash: string, expiresAt: Date): Promise<void>;
  sessionExists(tokenHash: string): Promise<boolean>;
  deleteSession(tokenHash: string): Promise<void>;
  investigation(): Promise<InvestigationResponse>;
  hostDetail(endpointId: string): Promise<HostDetail | null>;
  revisionEvents(afterRevision: number): Promise<RevisionEvent[]>;
  close(): Promise<void>;
}
