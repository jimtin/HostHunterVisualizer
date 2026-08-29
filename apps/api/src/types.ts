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
  kind: "run-activated" | "host-observation" | "forensic-event" | "process-projection";
  endpoint_id?: string;
}

export interface ProducerStatus {
  status: "ready";
  service: "hosthunter-visualizer";
  api_version: "1.0.0";
  collection_run_schema_version: "1.0.0";
  host_observation_schema_version: "1.0.0";
  process_event_schema_version: "1.0.0";
  active_collection_run_id: string | null;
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

export interface ProcessStartEvent extends JsonObject {
  "@timestamp": string;
  event: { id: string; action: "process-started" };
  host: { id: string; hostname?: string; name?: string };
  process: {
    pid: number;
    name: string;
    executable: string;
    command_line?: string;
    token_elevation: string;
    integrity_level?: string;
    parent: { pid: number; name?: string; executable?: string };
  };
  user: { id: string; name: string; domain: string; logon_id: string };
  hosthunter: {
    schema: { name: "process.start"; version: "1.0.0" };
    collection_run: { id: string };
    source: {
      provider: string;
      channel: string;
      event_code: string;
      event_version: number;
      record_id: string;
      computer: string;
    };
    provenance: {
      transport: string;
      collected_at: string;
      normalizer: { name: string; version: string };
    };
  };
}

export interface ForensicEventReceipt {
  status: "created" | "replayed";
  collection_run_id: string;
  event_id: string;
  host_id: string;
  event_type: "process.start";
  schema_version: "1.0.0";
  processing_state:
    | "pending"
    | "processing"
    | "completed"
    | "retryable_failure"
    | "terminal_failure";
  content_sha256: string;
  received_at: string;
}

export interface ProcessStartItem {
  event_id: string;
  process_instance_id: string;
  pid: number;
  name: string;
  executable: string;
  command_line?: string;
  token_elevation: string;
  integrity_level?: string;
  parent_pid: number;
  parent_event_id?: string;
  correlation_quality: "derived" | "unresolved";
  occurred_at: string;
  processing_state: "completed";
  evidence: Record<string, unknown>;
}

export interface ProcessWindowResponse {
  endpoint_id: string;
  items: ProcessStartItem[];
  limit: number;
  has_more: boolean;
  processing: {
    pending: number;
    retrying: number;
    failed: number;
    failures: Array<{
      event_id: string;
      error_code: string;
      evidence: Record<string, unknown>;
    }>;
  };
}

export class StoreConflict extends Error {}
export class InactiveRun extends Error {}
export class StaleRun extends Error {}

export interface Store {
  ready(): Promise<boolean>;
  producerStatus(): Promise<ProducerStatus>;
  activateRun(request: RunRequest, rawBody: Buffer, digest: string): Promise<RunReceipt>;
  ingestObservation(
    observation: Observation,
    rawBody: Buffer,
    digest: string,
  ): Promise<ObservationReceipt>;
  ingestForensicEvent(
    event: ProcessStartEvent,
    rawBody: Buffer,
    digest: string,
  ): Promise<ForensicEventReceipt>;
  processPendingEvents(limit?: number): Promise<number>;
  processWindow(
    endpointId: string,
    options: { limit: number; search?: string; from?: string; to?: string },
  ): Promise<ProcessWindowResponse>;
  createSession(tokenHash: string, expiresAt: Date): Promise<void>;
  sessionExists(tokenHash: string): Promise<boolean>;
  deleteSession(tokenHash: string): Promise<void>;
  investigation(): Promise<InvestigationResponse>;
  hostDetail(endpointId: string): Promise<HostDetail | null>;
  revisionEvents(afterRevision: number): Promise<RevisionEvent[]>;
  close(): Promise<void>;
}
