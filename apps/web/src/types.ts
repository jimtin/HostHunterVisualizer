import type {
  HostDetail as ContractHostDetail,
  HostSummary as ContractHostSummary,
  ProcessStartItem as ContractProcessStartItem,
  ProcessWindowResponse as ContractProcessWindowResponse,
  InvestigationResponse,
} from "@hosthunter/contracts";

export type CollectionStatus = "complete" | "partial" | "unavailable" | "failed";
export type Freshness = "current" | "stale";
export type MembershipType = "domain" | "workgroup" | "none" | "unknown";

export interface Membership {
  type: MembershipType;
  name?: string;
  directory_role?: string;
}

export interface HostOperatingSystem {
  type?: string;
  family?: string;
  name?: string;
  full?: string;
  version?: string;
  platform?: string;
  kernel?: string;
  edition?: string;
  build?: string;
}

export type HostSummary = ContractHostSummary;

export interface InvestigationRun {
  collection_run_id: string;
  started_at: string;
  revision: number;
}

export type InvestigationSnapshot = InvestigationResponse;

export interface FieldResult {
  field: string;
  status: string;
  source_method: string;
  observed_at?: string;
  detail?: string;
}

export interface CimObservation {
  "@timestamp"?: string;
  event?: Record<string, unknown>;
  agent?: Record<string, unknown>;
  host?: Record<string, unknown> & { os?: Record<string, unknown> };
  related?: Record<string, unknown>;
  hosthunter?: Record<string, unknown> & {
    collection?: { field_results?: FieldResult[]; [key: string]: unknown };
  };
}

export type HostDetail = Omit<ContractHostDetail, "observation"> & { observation: CimObservation };

export type ConnectionState = "connected" | "reconnecting" | "offline";

export type ProcessStartItem = ContractProcessStartItem;
export type ProcessWindowResponse = ContractProcessWindowResponse;

export interface HostFilters {
  search: string;
  membership: string;
  os: string;
  status: string;
}
