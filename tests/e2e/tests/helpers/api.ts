import { createHash, randomUUID } from "node:crypto";
import type { APIRequestContext } from "@playwright/test";

const baseURL = process.env.E2E_BASE_URL ?? "http://127.0.0.1:4310";

export type CollectionStatus = "complete" | "partial" | "unavailable" | "failed";
export type MembershipType = "domain" | "workgroup" | "none" | "unknown";

export interface HostSeed {
  hostname: string;
  membership?: MembershipType;
  membershipName?: string;
  osType?: "windows" | "linux";
  status?: CollectionStatus;
  collectedAt?: string;
  longMetadata?: boolean;
}

function producerToken(): string {
  const token = process.env.E2E_PRODUCER_TOKEN;
  if (!token) throw new Error("E2E_PRODUCER_TOKEN is required");
  return token;
}

function digest(body: string): string {
  return createHash("sha256").update(body, "utf8").digest("hex");
}

function headers(body: string): Record<string, string> {
  return {
    Authorization: `Bearer ${producerToken()}`,
    "Content-Type": "application/json",
    "X-HostHunter-Content-SHA256": digest(body),
  };
}

export async function activateRun(
  request: APIRequestContext,
  runId = randomUUID(),
): Promise<string> {
  const body = JSON.stringify({
    schema_version: "1.0.0",
    collection_run_id: runId,
    started_at: new Date().toISOString(),
    producer: { name: "HostHunter", version: "e2e" },
  });
  const response = await request.put(`${baseURL}/api/v1/collection-runs/${runId}`, {
    data: body,
    headers: headers(body),
  });
  if (response.status() !== 201) {
    throw new Error(`activate run failed (${response.status()}): ${await response.text()}`);
  }
  return runId;
}

function fieldResult(
  field: string,
  status: "observed" | "not_reported" | "not_applicable" | "collection_failed",
  observedAt: string,
  detail?: string,
) {
  return {
    field,
    status,
    source_method: "hosthunter_target",
    ...(status === "observed" ? { observed_at: observedAt } : {}),
    ...(detail ? { detail } : {}),
  };
}

export function makeObservation(runId: string, seed: HostSeed, index: number) {
  const eventId = randomUUID();
  const observedAt = seed.collectedAt ?? new Date().toISOString();
  const status = seed.status ?? "complete";
  const membership = seed.membership ?? "domain";
  const osType = seed.osType ?? "windows";
  const alphabet = "abcdefghijklmnopqrstuvwxyz234567";
  const hostSuffix = Array.from(
    { length: 52 },
    (_, position) => alphabet[(index + position) % alphabet.length],
  ).join("");
  const hostId = `hh_${hostSuffix}`;
  const longValue = "evidence-segment-".repeat(24);
  const missing = status === "complete" ? "observed" : "not_reported";

  const observation = {
    "@timestamp": observedAt,
    ecs: { version: "9.5.0" },
    event: {
      id: eventId,
      kind: "asset",
      category: ["host"],
      type: status === "failed" || status === "unavailable" ? ["error"] : ["info"],
      action:
        status === "failed" || status === "unavailable"
          ? "host-details-collection-failed"
          : "host-details-collected",
      dataset: "hosthunter.host_details",
      module: "hosthunter",
      provider: "HostHunter",
      created: observedAt,
      hash: createHash("sha256").update(`${runId}:${eventId}`).digest("hex"),
      outcome: status === "failed" || status === "unavailable" ? "failure" : "success",
    },
    agent: {
      id: "22222222-2222-4222-8222-222222222222",
      name: "hosthunter-e2e-controller",
      type: "hosthunter",
      version: "e2e",
    },
    host: {
      id: hostId,
      hostname: seed.hostname,
      ...(membership === "unknown" ? {} : { name: `${seed.hostname.toLowerCase()}.lab.example` }),
      ...(membership === "domain" ? { domain: seed.membershipName ?? "LAB.EXAMPLE" } : {}),
      architecture: "x86_64",
      ip: [`192.0.2.${index + 10}`],
      os: {
        type: osType,
        family: osType,
        name: osType === "windows" ? "Windows 11 Pro" : "Ubuntu",
        full: seed.longMetadata
          ? longValue
          : osType === "windows"
            ? "Microsoft Windows 11 Pro"
            : "Ubuntu 24.04 LTS",
        version: osType === "windows" ? "10.0.26100" : "24.04",
        platform: osType,
        ...(osType === "linux" ? { kernel: "6.8.0-e2e" } : {}),
      },
    },
    related: { ip: [`192.0.2.${index + 10}`] },
    hosthunter: {
      schema: { name: "host-details", version: "1.0.0" },
      target: {
        name: seed.longMetadata ? `${seed.hostname}-${longValue}`.slice(0, 128) : seed.hostname,
        connection_address: `192.0.2.${index + 10}`,
        port: 22,
      },
      identity: { strategy: "platform_instance_hmac_sha256", match_status: "new" },
      membership: {
        type: membership,
        ...(membership === "domain" || membership === "workgroup"
          ? { name: seed.membershipName ?? (membership === "domain" ? "LAB.EXAMPLE" : "WORKGROUP") }
          : {}),
        directory_role: membership === "domain" ? "member_workstation" : "unknown",
      },
      os: { build: "26100", edition: seed.longMetadata ? longValue.slice(0, 256) : "Professional" },
      hardware: {
        manufacturer: seed.longMetadata ? longValue.slice(0, 256) : "Example Systems",
        model: seed.longMetadata ? longValue.slice(0, 256) : "Forensic Fixture",
        logical_processor_count: 8,
        total_memory_bytes: 17179869184,
      },
      network: {
        interfaces: [{ name: "Ethernet", addresses: [`192.0.2.${index + 10}`] }],
      },
      boot: { time: "2026-08-27T22:00:00.000Z" },
      time_zone: { id: "Australia/Sydney", utc_offset_seconds: 36_000 },
      collection_run: { id: runId },
      collection: {
        status,
        last_successful_connection_at: observedAt,
        field_results: [
          fieldResult("host.hostname", "observed", observedAt),
          fieldResult(
            "host.name",
            missing,
            observedAt,
            missing === "observed" ? undefined : "No explicit FQDN was reported.",
          ),
          fieldResult(
            "host.domain",
            membership === "domain" ? "observed" : "not_applicable",
            observedAt,
          ),
          fieldResult(
            "host.os.full",
            status === "unavailable" ? "collection_failed" : "observed",
            observedAt,
            status === "unavailable" ? "Remote query was unavailable." : undefined,
          ),
          fieldResult("hosthunter.membership.type", "observed", observedAt),
          fieldResult(
            "hosthunter.hardware.model",
            missing,
            observedAt,
            missing === "observed" ? undefined : "Hardware model was not reported.",
          ),
        ],
      },
      provenance: {
        engine_operation: "GetHostDetails",
        transport: "powershell7_over_ssh",
        controller_platform: "linux_container",
        source_methods: ["hosthunter_target"],
      },
      audit: {
        batch_id: createHash("md5").update(runId).digest("hex"),
        invocation_id: createHash("md5").update(eventId).digest("hex"),
      },
    },
  };

  return { eventId, hostId, observation };
}

export async function ingestHost(
  request: APIRequestContext,
  runId: string,
  seed: HostSeed,
  index: number,
): Promise<{ eventId: string; hostId: string }> {
  const { eventId, hostId, observation } = makeObservation(runId, seed, index);
  const body = JSON.stringify(observation);
  const response = await request.put(
    `${baseURL}/api/v1/collection-runs/${runId}/host-observations/${eventId}`,
    { data: body, headers: headers(body) },
  );
  if (response.status() !== 201) {
    throw new Error(`ingest host failed (${response.status()}): ${await response.text()}`);
  }
  return { eventId, hostId };
}

export function makeProcessStart(
  runId: string,
  hostId: string,
  seed: {
    pid: number;
    name: string;
    executable: string;
    parentPid: number;
    parentName?: string;
    commandLine?: string;
    occurredAt: string;
    recordId: string;
  },
) {
  const eventId = randomUUID();
  return {
    eventId,
    event: {
      "@timestamp": seed.occurredAt,
      ecs: { version: "9.5.0" },
      event: {
        id: eventId,
        kind: "event",
        category: ["process"],
        type: ["start"],
        action: "process-started",
        dataset: "hosthunter.process_start",
        module: "hosthunter",
        provider: "HostHunter",
        created: seed.occurredAt,
        hash: createHash("sha256").update(`${runId}:${eventId}`).digest("hex"),
      },
      agent: {
        id: "22222222-2222-4222-8222-222222222222",
        name: "hosthunter-e2e-controller",
        type: "hosthunter",
        version: "e2e",
      },
      host: { id: hostId, hostname: "PROCESS-HOST", name: "process-host.lab.example" },
      process: {
        pid: seed.pid,
        name: seed.name,
        executable: seed.executable,
        ...(seed.commandLine ? { command_line: seed.commandLine } : {}),
        token_elevation: "limited",
        integrity_level: "medium",
        parent: { pid: seed.parentPid, ...(seed.parentName ? { name: seed.parentName } : {}) },
      },
      user: { id: "S-1-5-18", name: "PROCESS-HOST$", domain: "LAB", logon_id: "999" },
      hosthunter: {
        schema: { name: "process.start", version: "1.0.0" },
        collection_run: { id: runId },
        source: {
          provider: "Microsoft-Windows-Security-Auditing",
          channel: "Security",
          event_code: "4688",
          event_version: 2,
          record_id: seed.recordId,
          computer: "PROCESS-HOST.lab.example",
        },
        process: {
          target_user: { id: "S-1-5-21-1000", name: "analyst", domain: "LAB", logon_id: "42" },
        },
        provenance: {
          transport: "event-log-export",
          collected_at: seed.occurredAt,
          normalizer: { name: "HostHunter.Security4688", version: "1.0.0" },
        },
      },
    },
  };
}

export async function ingestProcessStart(
  request: APIRequestContext,
  runId: string,
  hostId: string,
  seed: Parameters<typeof makeProcessStart>[2],
): Promise<string> {
  const { eventId, event } = makeProcessStart(runId, hostId, seed);
  const body = JSON.stringify(event);
  const response = await request.put(
    `${baseURL}/api/v1/collection-runs/${runId}/events/${eventId}`,
    { data: body, headers: headers(body) },
  );
  if (response.status() !== 201) {
    throw new Error(`ingest process failed (${response.status()}): ${await response.text()}`);
  }
  return eventId;
}

export async function seedHosts(
  request: APIRequestContext,
  seeds: HostSeed[],
): Promise<{ runId: string; hostIds: string[] }> {
  const runId = await activateRun(request);
  const hostIds: string[] = [];
  for (const [index, seed] of seeds.entries()) {
    const result = await ingestHost(request, runId, seed, index);
    hostIds.push(result.hostId);
  }
  return { runId, hostIds };
}
