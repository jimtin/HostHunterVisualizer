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
