import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import {
  loadDemoData,
  prepareDemoObservation,
  prepareDemoProcessEvent,
  runDemoProducer,
  uuidFromSeed,
} from "./demo-producer.js";
import type { Observation, ProcessStartEvent } from "./types.js";

const cimDirectory = fileURLToPath(new URL("../../../CIM_Specification/", import.meta.url));
const fixture = JSON.parse(
  readFileSync(resolve(cimDirectory, "examples/windows-complete.v1.json"), "utf8"),
) as Observation;
const processFixture = JSON.parse(
  readFileSync(resolve(cimDirectory, "examples/process-start.v1.json"), "utf8"),
) as ProcessStartEvent;
const runId = "33333333-3333-4333-8333-333333333339";
const startedAt = "2026-08-29T01:00:00.000Z";

function jsonResponse(value: unknown, status = 200): Response {
  return new Response(JSON.stringify(value), {
    status,
    headers: { "content-type": "application/json" },
  });
}

describe("demo producer", () => {
  it("derives stable UUIDs and rewrites only run/event timing identities", () => {
    expect(uuidFromSeed("same")).toBe(uuidFromSeed("same"));
    expect(uuidFromSeed("same")).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
    const prepared = prepareDemoObservation(fixture, runId, startedAt, 0);
    expect(prepared.host.id).toBe(fixture.host.id);
    expect(prepared.event.id).not.toBe(fixture.event.id);
    expect(prepared.hosthunter.collection_run.id).toBe(runId);
    expect(prepared["@timestamp"]).toBe("2026-08-29T01:00:01.000Z");
    expect(fixture.hosthunter.collection_run.id).not.toBe(runId);

    const sparse = structuredClone(fixture) as Observation & {
      hosthunter: Observation["hosthunter"] & {
        collection: Observation["hosthunter"]["collection"] & {
          last_successful_connection_at?: string;
          field_results?: unknown[];
        };
      };
    };
    delete sparse.hosthunter.collection.last_successful_connection_at;
    delete sparse.hosthunter.collection.field_results;
    expect(prepareDemoObservation(sparse, runId, startedAt, 1)["@timestamp"]).toBe(
      "2026-08-29T01:00:02.000Z",
    );
    const process = prepareDemoProcessEvent(processFixture, runId, startedAt, 0);
    expect(process.event.id).not.toBe(processFixture.event.id);
    expect(process.hosthunter.collection_run.id).toBe(runId);
    expect(process.hosthunter.source.record_id).toBe("9000");
  });

  it("checks compatibility then signs activation and observation bytes", async () => {
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        jsonResponse({
          status: "ready",
          service: "hosthunter-visualizer",
          api_version: "1.0.0",
          collection_run_schema_version: "1.0.0",
          host_observation_schema_version: "1.0.0",
          process_event_schema_version: "1.0.0",
          active_collection_run_id: null,
        }),
      )
      .mockResolvedValueOnce(jsonResponse({ status: "activated" }, 201))
      .mockResolvedValueOnce(jsonResponse({ status: "created" }, 201));
    await expect(
      loadDemoData({
        baseUrl: "http://visualizer/",
        token: "not-logged-token",
        runId,
        startedAt,
        observations: [fixture],
        fetchImpl,
      }),
    ).resolves.toEqual({ collection_run_id: runId, hosts_loaded: 1, process_events_loaded: 0 });
    expect(fetchImpl).toHaveBeenCalledTimes(3);
    const [, activation] = fetchImpl.mock.calls;
    const activationOptions = activation?.[1];
    expect(activationOptions).toBeDefined();
    const body = String(activationOptions?.body);
    const activationHeaders = activationOptions?.headers as Record<string, string> | undefined;
    expect(activationHeaders?.["X-HostHunter-Content-SHA256"]).toBe(
      createHash("sha256").update(body).digest("hex"),
    );
  });

  it("rejects incompatible status and returns bounded failure codes without secrets", async () => {
    for (const incompatible of [
      { service: "other-service" },
      { api_version: "2.0.0" },
      { collection_run_schema_version: "2.0.0" },
      { host_observation_schema_version: "2.0.0" },
      { process_event_schema_version: "2.0.0" },
    ]) {
      await expect(
        loadDemoData({
          baseUrl: "http://visualizer",
          token: "super-secret-token",
          runId,
          startedAt,
          observations: [],
          fetchImpl: vi.fn<typeof fetch>().mockResolvedValue(
            jsonResponse({
              service: "hosthunter-visualizer",
              api_version: "1.0.0",
              collection_run_schema_version: "1.0.0",
              host_observation_schema_version: "1.0.0",
              process_event_schema_version: "1.0.0",
              ...incompatible,
            }),
          ),
        }),
      ).rejects.toThrow("incompatible");
    }

    const failure = await loadDemoData({
      baseUrl: "http://visualizer",
      token: "super-secret-token",
      runId,
      startedAt,
      observations: [],
      fetchImpl: vi
        .fn<typeof fetch>()
        .mockResolvedValue(
          jsonResponse({ code: "unauthorized", detail: "super-secret-token" }, 401),
        ),
    }).catch((error: unknown) => error as Error);
    if (!(failure instanceof Error)) throw new Error("Expected demo request failure");
    expect(failure.message).toContain("unauthorized");
    expect(failure.message).not.toContain("super-secret-token");
  });

  it("handles empty and non-JSON responses without reflecting response bodies", async () => {
    for (const response of [
      new Response(null, { status: 200 }),
      new Response("not-json", { status: 200 }),
    ]) {
      await expect(
        loadDemoData({
          baseUrl: "http://visualizer",
          token: "token",
          runId,
          startedAt,
          observations: [],
          fetchImpl: vi.fn<typeof fetch>().mockResolvedValue(response),
        }),
      ).rejects.toThrow("incompatible");
    }
    await expect(
      loadDemoData({
        baseUrl: "http://visualizer",
        token: "token",
        runId,
        startedAt,
        observations: [],
        fetchImpl: vi
          .fn<typeof fetch>()
          .mockResolvedValue(new Response("private upstream body", { status: 503 })),
      }),
    ).rejects.toThrow("http_503");
  });

  it("loads root CIM fixtures through the CLI seam without printing credentials", async () => {
    const requests = vi.spyOn(globalThis, "fetch");
    requests
      .mockResolvedValueOnce(
        jsonResponse({
          status: "ready",
          service: "hosthunter-visualizer",
          api_version: "1.0.0",
          collection_run_schema_version: "1.0.0",
          host_observation_schema_version: "1.0.0",
          process_event_schema_version: "1.0.0",
          active_collection_run_id: null,
        }),
      )
      .mockResolvedValueOnce(jsonResponse({ status: "activated" }, 201))
      .mockResolvedValueOnce(jsonResponse({ status: "created" }, 201))
      .mockResolvedValueOnce(jsonResponse({ status: "created" }, 201))
      .mockResolvedValueOnce(jsonResponse({ status: "created" }, 201));
    const write = vi.fn();
    await expect(
      runDemoProducer(
        {
          PRODUCER_TOKEN: "cli-secret-token",
          VISUALIZER_URL: "http://visualizer",
          HH_DEMO_RUN_ID: runId,
          HH_DEMO_STARTED_AT: startedAt,
          CIM_SPECIFICATION_DIR: cimDirectory,
        },
        write,
      ),
    ).resolves.toEqual({ collection_run_id: runId, hosts_loaded: 2, process_events_loaded: 1 });
    expect(write).toHaveBeenCalledWith(
      expect.stringContaining("2 synthetic hosts and 1 process events"),
    );
    expect(write.mock.calls.flat().join(" ")).not.toContain("cli-secret-token");
    requests.mockRestore();
  });

  it("requires a producer token", async () => {
    await expect(
      runDemoProducer(
        {
          CIM_SPECIFICATION_DIR: cimDirectory,
          HH_DEMO_RUN_ID: runId,
          HH_DEMO_STARTED_AT: startedAt,
        },
        vi.fn(),
      ),
    ).rejects.toThrow("PRODUCER_TOKEN");
  });

  it("accepts a file-backed token and the default output writer", async () => {
    const requests = vi.spyOn(globalThis, "fetch");
    requests.mockImplementation(async () =>
      jsonResponse({
        status: "ready",
        service: "hosthunter-visualizer",
        api_version: "1.0.0",
        collection_run_schema_version: "1.0.0",
        host_observation_schema_version: "1.0.0",
        process_event_schema_version: "1.0.0",
        active_collection_run_id: null,
      }),
    );
    const output = vi.spyOn(process.stdout, "write").mockReturnValue(true);
    await runDemoProducer({
      PRODUCER_TOKEN_FILE: resolve(cimDirectory, "README.md"),
      VISUALIZER_URL: "http://visualizer",
      HH_DEMO_RUN_ID: runId,
      HH_DEMO_STARTED_AT: startedAt,
      CIM_SPECIFICATION_DIR: cimDirectory,
    });
    expect(output).toHaveBeenCalledWith(
      expect.stringContaining("2 synthetic hosts and 1 process events"),
    );
    output.mockRestore();
    requests.mockRestore();
  });

  it("uses documented runtime defaults", async () => {
    const requests = vi.spyOn(globalThis, "fetch");
    requests.mockImplementation(async () =>
      jsonResponse({
        status: "ready",
        service: "hosthunter-visualizer",
        api_version: "1.0.0",
        collection_run_schema_version: "1.0.0",
        host_observation_schema_version: "1.0.0",
        process_event_schema_version: "1.0.0",
        active_collection_run_id: null,
      }),
    );
    const result = await runDemoProducer({ PRODUCER_TOKEN: "runtime-default-token" }, vi.fn());
    expect(result.collection_run_id).toMatch(/^[0-9a-f-]{36}$/);
    expect(requests.mock.calls[0]?.[0]).toBe(
      "http://hosthunter-visualizer:3000/api/v1/producer/status",
    );
    requests.mockRestore();
  });
});
