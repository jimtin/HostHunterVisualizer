import type { HostDetail, HostSummary, InvestigationSnapshot } from "../types";

export const host: HostSummary = {
  endpoint_id: "hh_abcdefghijklmnopqrstuvwxyz234567abcdefghijklmnopqrst",
  hostname: "FIN-WS01",
  fqdn: "fin-ws01.example.test",
  membership: { type: "domain", name: "example.test", directory_role: "member_workstation" },
  os: {
    type: "windows",
    family: "Windows",
    name: "Windows 11",
    edition: "Enterprise",
    build: "26100",
  },
  collection_status: "complete",
  observed_at: "2026-08-28T01:02:03Z",
  freshness: "current",
};

export const snapshot: InvestigationSnapshot = {
  run: {
    collection_run_id: "018f0000-0000-7000-8000-000000000001",
    started_at: "2026-08-28T01:00:00Z",
    revision: 2,
  },
  hosts: [host],
  facets: { memberships: ["example.test"], os_families: ["Windows"], statuses: ["complete"] },
};

export const detail: HostDetail = {
  summary: host,
  observation: {
    "@timestamp": "2026-08-28T01:02:03Z",
    host: {
      id: host.endpoint_id,
      hostname: host.hostname,
      name: host.fqdn,
      architecture: "x86_64",
      ip: ["10.0.0.10"],
      os: {
        type: "windows",
        family: "Windows",
        name: "Windows 11",
        full: "Windows 11 Enterprise",
        version: "11",
        platform: "windows",
        kernel: "10.0",
      },
    },
    event: { id: "event-id", created: "2026-08-28T01:02:04Z" },
    agent: { name: "HostHunter", version: "1.0.0" },
    hosthunter: {
      identity: { strategy: "persisted_random", match_status: "exact" },
      membership: host.membership,
      os: { edition: "Enterprise", build: "26100" },
      hardware: {
        manufacturer: "Contoso",
        model: "Model X",
        logical_processor_count: 8,
        total_memory_bytes: 17179869184,
      },
      network: { interfaces: [{ name: "Ethernet", addresses: ["10.0.0.10"] }] },
      boot: { time: "2026-08-27T01:02:03Z" },
      time_zone: { id: "AUS Eastern Standard Time", utc_offset_seconds: 36000 },
      target: { name: "FIN-WS01", connection_address: "10.0.0.10", port: 22 },
      collection: {
        status: "complete",
        last_successful_connection_at: "2026-08-28T01:02:00Z",
        field_results: [
          {
            field: "host.hostname",
            status: "observed",
            source_method: "dotnet_environment",
            observed_at: "2026-08-28T01:02:03Z",
          },
          {
            field: "hosthunter.membership.name",
            status: "access_denied",
            source_method: "win32_computer_system",
            detail: "Denied",
          },
        ],
      },
      provenance: {
        engine_operation: "GetHostDetails",
        transport: "powershell7_over_ssh",
        controller_platform: "linux_container",
        source_methods: ["dotnet_environment"],
      },
      audit: { batch_id: "a".repeat(32), invocation_id: "b".repeat(32) },
    },
  },
};
