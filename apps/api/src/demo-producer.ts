import { createHash, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import type { Observation, ProcessStartEvent, ProducerStatus, RunRequest } from "./types.js";

type Fetch = typeof fetch;

export interface DemoLoadOptions {
  baseUrl: string;
  token: string;
  runId: string;
  startedAt: string;
  observations: Observation[];
  processEvents?: ProcessStartEvent[];
  fetchImpl?: Fetch;
}

export interface DemoLoadResult {
  collection_run_id: string;
  hosts_loaded: number;
  process_events_loaded: number;
}

export function prepareDemoProcessEvent(
  template: ProcessStartEvent,
  runId: string,
  startedAt: string,
  index: number,
): ProcessStartEvent {
  const event = structuredClone(template);
  const occurredAt = new Date(new Date(startedAt).getTime() + (index + 10) * 1_000).toISOString();
  event["@timestamp"] = occurredAt;
  event.event.id = uuidFromSeed(`${runId}:process:${index}`);
  event.hosthunter.collection_run.id = runId;
  event.hosthunter.source.record_id = String(9_000 + index);
  return event;
}

export function uuidFromSeed(seed: string): string {
  const bytes = Buffer.from(createHash("sha256").update(seed).digest().subarray(0, 16));
  bytes.writeUInt8((bytes.readUInt8(6) & 0x0f) | 0x40, 6);
  bytes.writeUInt8((bytes.readUInt8(8) & 0x3f) | 0x80, 8);
  const hex = bytes.toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function prepareDemoObservation(
  template: Observation,
  runId: string,
  startedAt: string,
  index: number,
): Observation {
  const observation = structuredClone(template) as Observation & {
    event: Observation["event"] & { created?: string };
    hosthunter: Observation["hosthunter"] & {
      collection: Observation["hosthunter"]["collection"] & {
        last_successful_connection_at?: string;
        field_results?: Array<{ observed_at?: string }>;
      };
    };
  };
  const observedAt = new Date(new Date(startedAt).getTime() + (index + 1) * 1_000).toISOString();
  observation["@timestamp"] = observedAt;
  observation.event.id = uuidFromSeed(`${runId}:host:${index}`);
  observation.event.created = observedAt;
  observation.hosthunter.collection_run.id = runId;
  if (observation.hosthunter.collection.last_successful_connection_at) {
    observation.hosthunter.collection.last_successful_connection_at = observedAt;
  }
  for (const result of observation.hosthunter.collection.field_results ?? []) {
    if (result.observed_at) result.observed_at = observedAt;
  }
  return observation;
}

function digest(body: string): string {
  return createHash("sha256").update(body, "utf8").digest("hex");
}

async function responseBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text.slice(0, 512);
  }
}

async function requestJson(
  fetchImpl: Fetch,
  url: string,
  token: string,
  method: "GET" | "PUT",
  value?: object,
): Promise<unknown> {
  const body = value ? JSON.stringify(value) : undefined;
  const response = await fetchImpl(url, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(body
        ? {
            "Content-Type": "application/json",
            "X-HostHunter-Content-SHA256": digest(body),
          }
        : {}),
    },
    ...(body ? { body } : {}),
  });
  const payload = await responseBody(response);
  if (!response.ok) {
    const code =
      payload && typeof payload === "object" && "code" in payload
        ? String((payload as { code: unknown }).code)
        : `http_${response.status}`;
    throw new Error(`Visualizer producer request failed (${code})`);
  }
  return payload;
}

export async function loadDemoData(options: DemoLoadOptions): Promise<DemoLoadResult> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const baseUrl = options.baseUrl.replace(/\/$/, "");
  const status = await requestJson(
    fetchImpl,
    `${baseUrl}/api/v1/producer/status`,
    options.token,
    "GET",
  );
  if (
    !status ||
    typeof status !== "object" ||
    (status as ProducerStatus).service !== "hosthunter-visualizer" ||
    (status as ProducerStatus).api_version !== "1.0.0" ||
    (status as ProducerStatus).collection_run_schema_version !== "1.0.0" ||
    (status as ProducerStatus).host_observation_schema_version !== "1.0.0" ||
    (status as ProducerStatus).process_event_schema_version !== "1.0.0"
  ) {
    throw new Error("Visualizer producer contract is incompatible with demo data v1");
  }

  const run: RunRequest = {
    schema_version: "1.0.0",
    collection_run_id: options.runId,
    started_at: options.startedAt,
    producer: { name: "HostHunter", version: "visualizer-demo-1.0.0" },
  };
  await requestJson(
    fetchImpl,
    `${baseUrl}/api/v1/collection-runs/${options.runId}`,
    options.token,
    "PUT",
    run,
  );

  for (const [index, template] of options.observations.entries()) {
    const observation = prepareDemoObservation(template, options.runId, options.startedAt, index);
    await requestJson(
      fetchImpl,
      `${baseUrl}/api/v1/collection-runs/${options.runId}/host-observations/${observation.event.id}`,
      options.token,
      "PUT",
      observation,
    );
  }
  for (const [index, template] of (options.processEvents ?? []).entries()) {
    const event = prepareDemoProcessEvent(template, options.runId, options.startedAt, index);
    await requestJson(
      fetchImpl,
      `${baseUrl}/api/v1/collection-runs/${options.runId}/events/${event.event.id}`,
      options.token,
      "PUT",
      event,
    );
  }
  return {
    collection_run_id: options.runId,
    hosts_loaded: options.observations.length,
    process_events_loaded: options.processEvents?.length ?? 0,
  };
}

function readToken(env: NodeJS.ProcessEnv): string {
  const value = env.PRODUCER_TOKEN?.trim();
  const path = env.PRODUCER_TOKEN_FILE;
  const token = value || (path ? readFileSync(path, "utf8").trim() : "");
  if (!token) throw new Error("PRODUCER_TOKEN or PRODUCER_TOKEN_FILE is required");
  return token;
}

function readObservations(cimDirectory: string): Observation[] {
  return ["windows-complete.v1.json", "linux-partial.v1.json"].map(
    (name) =>
      JSON.parse(readFileSync(resolve(cimDirectory, "examples", name), "utf8")) as Observation,
  );
}

function readProcessEvents(cimDirectory: string): ProcessStartEvent[] {
  return ["process-start.v1.json"].map(
    (name) =>
      JSON.parse(
        readFileSync(resolve(cimDirectory, "examples", name), "utf8"),
      ) as ProcessStartEvent,
  );
}

export async function runDemoProducer(
  env: NodeJS.ProcessEnv = process.env,
  write: (message: string) => void = (message) => process.stdout.write(`${message}\n`),
): Promise<DemoLoadResult> {
  const cimDirectory =
    env.CIM_SPECIFICATION_DIR ??
    fileURLToPath(new URL("../../../CIM_Specification/", import.meta.url));
  const result = await loadDemoData({
    baseUrl: env.VISUALIZER_URL ?? "http://hosthunter-visualizer:3000",
    token: readToken(env),
    runId: env.HH_DEMO_RUN_ID ?? randomUUID(),
    startedAt: env.HH_DEMO_STARTED_AT ?? new Date().toISOString(),
    observations: readObservations(cimDirectory),
    processEvents: readProcessEvents(cimDirectory),
  });
  write(
    `Loaded ${result.hosts_loaded} synthetic hosts and ${result.process_events_loaded} process events into mission ${result.collection_run_id}.`,
  );
  return result;
}

const isEntrypoint =
  process.argv[1] !== undefined && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;
/* v8 ignore start -- exercised by the Compose demo service journey */
if (isEntrypoint) {
  runDemoProducer().catch((error: unknown) => {
    process.stderr.write(`${error instanceof Error ? error.message : "Demo producer failed"}\n`);
    process.exitCode = 1;
  });
}
/* v8 ignore stop */
