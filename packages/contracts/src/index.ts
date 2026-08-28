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
