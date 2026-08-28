import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { buildApp } from "./app.js";
import type { Config } from "./config.js";
import { sha256 } from "./security.js";
import {
  InactiveRun,
  type Observation,
  type RunReceipt,
  type RunRequest,
  StaleRun,
  type Store,
  StoreConflict,
} from "./types.js";

const config: Config = {
  host: "127.0.0.1",
  port: 3000,
  databaseUrl: "unused",
  producerToken: "producer-secret",
  operatorPassword: "operator-secret",
  sessionSecret: "session-secret",
  sessionTtlSeconds: 60,
  staleAfterSeconds: 86_400,
  cookieSecure: false,
  loginRateLimitMax: 5,
  producerRateLimitMax: 300,
};
const run: RunRequest = {
  schema_version: "1.0.0",
  collection_run_id: "33333333-3333-4333-8333-333333333333",
  started_at: "2026-08-28T01:00:00.000Z",
  producer: { name: "HostHunter", version: "0.3.0" },
};
const observation = JSON.parse(
  readFileSync(
    resolve(
      fileURLToPath(new URL("../../../packages/contracts/examples/", import.meta.url)),
      "windows-complete.v1.json",
    ),
    "utf8",
  ),
) as Observation;

class FakeStore implements Store {
  sessions = new Set<string>();
  runError?: Error;
  observationError?: Error;
  closed = false;
  readyStatus = true;
  runStatus: "activated" | "replayed" = "activated";
  observationStatus: "created" | "replayed" = "created";
  events = [] as Awaited<ReturnType<Store["revisionEvents"]>>;
  async ready() {
    return this.readyStatus;
  }
  async activateRun(_request: RunRequest, _raw: Buffer, digest: string): Promise<RunReceipt> {
    if (this.runError) throw this.runError;
    return {
      status: this.runStatus,
      collection_run_id: run.collection_run_id,
      content_sha256: digest,
      activated_at: "2026-08-28T01:00:00.000Z",
      pruned_run_count: 0,
    };
  }
  async ingestObservation(value: Observation, _raw: Buffer, digest: string) {
    if (this.observationError) throw this.observationError;
    return {
      status: this.observationStatus,
      collection_run_id: value.hosthunter.collection_run.id,
      event_id: value.event.id,
      host_id: value.host.id,
      content_sha256: digest,
      received_at: "2026-08-28T01:02:04.000Z",
    };
  }
  async createSession(hash: string) {
    this.sessions.add(hash);
  }
  async sessionExists(hash: string) {
    return this.sessions.has(hash);
  }
  async deleteSession(hash: string) {
    this.sessions.delete(hash);
  }
  async investigation() {
    return { run: null, hosts: [], facets: { memberships: [], os_families: [], statuses: [] } };
  }
  async hostDetail(endpointId: string) {
    return endpointId === observation.host.id
      ? {
          summary: {
            endpoint_id: endpointId,
            membership: { type: "domain" as const },
            os: {},
            collection_status: "complete" as const,
            observed_at: observation["@timestamp"],
            freshness: "current" as const,
          },
          observation,
        }
      : null;
  }
  async revisionEvents() {
    return this.events;
  }
  async close() {
    this.closed = true;
  }
}

function signed(body: object) {
  const payload = JSON.stringify(body);
  return {
    payload,
    headers: {
      authorization: "Bearer producer-secret",
      "content-type": "application/json",
      "x-hosthunter-content-sha256": sha256(payload),
    },
  };
}

describe("API contract", () => {
  it("activates signed collection runs", async () => {
    const app = buildApp(config, new FakeStore());
    const request = signed(run);
    const response = await app.inject({
      method: "PUT",
      url: `/api/v1/collection-runs/${run.collection_run_id}`,
      payload: request.payload,
      headers: request.headers,
    });
    expect(response.statusCode).toBe(201);
    expect(response.json()).toMatchObject({
      status: "activated",
      collection_run_id: run.collection_run_id,
    });
    await app.close();
  });

  it("returns 200 for immutable run and observation replays", async () => {
    const store = new FakeStore();
    store.runStatus = "replayed";
    store.observationStatus = "replayed";
    const app = buildApp(config, store);
    const runRequest = signed(run);
    expect(
      (
        await app.inject({
          method: "PUT",
          url: `/api/v1/collection-runs/${run.collection_run_id}`,
          payload: runRequest.payload,
          headers: runRequest.headers,
        })
      ).statusCode,
    ).toBe(200);
    const observationRequest = signed(observation);
    expect(
      (
        await app.inject({
          method: "PUT",
          url: `/api/v1/collection-runs/${run.collection_run_id}/host-observations/${observation.event.id}`,
          payload: observationRequest.payload,
          headers: observationRequest.headers,
        })
      ).statusCode,
    ).toBe(200);
    await app.close();
  });

  it.each([
    [new StoreConflict(), "idempotency_conflict"],
    [new StaleRun(), "stale_collection_run"],
  ])("maps run conflicts", async (error, code) => {
    const store = new FakeStore();
    store.runError = error;
    const app = buildApp(config, store);
    const request = signed(run);
    const response = await app.inject({
      method: "PUT",
      url: `/api/v1/collection-runs/${run.collection_run_id}`,
      payload: request.payload,
      headers: request.headers,
    });
    expect(response.statusCode).toBe(409);
    expect(response.json().code).toBe(code);
    await app.close();
  });

  it("rejects missing credentials, bad digests, identity mismatch, schema violations, and oversized bodies", async () => {
    const app = buildApp(config, new FakeStore());
    const request = signed(run);
    expect(
      (
        await app.inject({
          method: "PUT",
          url: `/api/v1/collection-runs/${run.collection_run_id}`,
          payload: request.payload,
          headers: { ...request.headers, authorization: "" },
        })
      ).statusCode,
    ).toBe(401);
    expect(
      (
        await app.inject({
          method: "PUT",
          url: `/api/v1/collection-runs/${run.collection_run_id}`,
          payload: request.payload,
          headers: { ...request.headers, "x-hosthunter-content-sha256": "0".repeat(64) },
        })
      ).json().code,
    ).toBe("digest_mismatch");
    const mismatch = signed({ ...run, collection_run_id: "99999999-9999-4999-8999-999999999999" });
    expect(
      (
        await app.inject({
          method: "PUT",
          url: `/api/v1/collection-runs/${run.collection_run_id}`,
          payload: mismatch.payload,
          headers: mismatch.headers,
        })
      ).json().code,
    ).toBe("identity_mismatch");
    const invalid = signed({ ...run, extra: true });
    expect(
      (
        await app.inject({
          method: "PUT",
          url: `/api/v1/collection-runs/${run.collection_run_id}`,
          payload: invalid.payload,
          headers: invalid.headers,
        })
      ).statusCode,
    ).toBe(422);
    const oversized = `{"padding":"${"x".repeat(262_144)}"}`;
    expect(
      (
        await app.inject({
          method: "PUT",
          url: `/api/v1/collection-runs/${run.collection_run_id}`,
          payload: oversized,
          headers: request.headers,
        })
      ).statusCode,
    ).toBe(413);
    expect(
      (
        await app.inject({
          method: "PUT",
          url: `/api/v1/collection-runs/${run.collection_run_id}`,
          payload: "{",
          headers: request.headers,
        })
      ).statusCode,
    ).toBe(400);
    await app.close();
  });

  it("ingests observations and maps inactive/conflicting runs", async () => {
    for (const [expected, error] of [
      [201, undefined],
      [409, new InactiveRun()],
      [409, new StoreConflict()],
    ] as const) {
      const store = new FakeStore();
      store.observationError = error;
      const app = buildApp(config, store);
      const request = signed(observation);
      const response = await app.inject({
        method: "PUT",
        url: `/api/v1/collection-runs/${run.collection_run_id}/host-observations/${observation.event.id}`,
        payload: request.payload,
        headers: request.headers,
      });
      expect(response.statusCode).toBe(expected);
      await app.close();
    }
  });

  it("rejects invalid observation identities and schema", async () => {
    const app = buildApp(config, new FakeStore());
    const valid = signed(observation);
    expect(
      (
        await app.inject({
          method: "PUT",
          url: `/api/v1/collection-runs/${run.collection_run_id}/host-observations/99999999-9999-4999-8999-999999999999`,
          payload: valid.payload,
          headers: valid.headers,
        })
      ).json().code,
    ).toBe("identity_mismatch");
    const invalid = signed({ ...observation, surprise: true });
    expect(
      (
        await app.inject({
          method: "PUT",
          url: `/api/v1/collection-runs/${run.collection_run_id}/host-observations/${observation.event.id}`,
          payload: invalid.payload,
          headers: invalid.headers,
        })
      ).statusCode,
    ).toBe(422);
    await app.close();
  });

  it("does not expose persistence errors", async () => {
    const store = new FakeStore();
    store.runError = new Error("database details");
    const app = buildApp(config, store);
    const request = signed(run);
    const response = await app.inject({
      method: "PUT",
      url: `/api/v1/collection-runs/${run.collection_run_id}`,
      payload: request.payload,
      headers: request.headers,
    });
    expect(response.statusCode).toBe(503);
    expect(response.body).not.toContain("database details");
    await app.close();
  });

  it("creates, reports, uses, and deletes operator sessions", async () => {
    const store = new FakeStore();
    const app = buildApp(config, store);
    expect((await app.inject({ method: "GET", url: "/api/v1/operator/session" })).json()).toEqual({
      authenticated: false,
    });
    expect(
      (
        await app.inject({
          method: "POST",
          url: "/api/v1/operator/session",
          payload: { password: "wrong" },
        })
      ).statusCode,
    ).toBe(401);
    const login = await app.inject({
      method: "POST",
      url: "/api/v1/operator/session",
      payload: { password: "operator-secret" },
    });
    const setCookie = login.headers["set-cookie"];
    const cookie = (Array.isArray(setCookie) ? setCookie[0] : setCookie)!.split(";")[0]!;
    expect(login.headers["set-cookie"]).not.toContain("Secure");
    expect(login.json()).toEqual({ authenticated: true });
    expect(login.headers["cache-control"]).toBe("no-store");
    expect(login.headers["content-security-policy"]).toContain("default-src 'self'");
    expect(login.headers["content-security-policy"]).not.toContain("upgrade-insecure-requests");
    expect(login.headers["strict-transport-security"]).toBeUndefined();
    expect(
      (
        await app.inject({ method: "GET", url: "/api/v1/operator/session", headers: { cookie } })
      ).json(),
    ).toEqual({ authenticated: true });
    expect(
      (await app.inject({ method: "GET", url: "/api/v1/investigation", headers: { cookie } }))
        .statusCode,
    ).toBe(200);
    expect(
      (
        await app.inject({
          method: "GET",
          url: `/api/v1/investigation/hosts/${observation.host.id}`,
          headers: { cookie },
        })
      ).statusCode,
    ).toBe(200);
    expect(
      (
        await app.inject({
          method: "GET",
          url: "/api/v1/investigation/hosts/bad",
          headers: { cookie },
        })
      ).statusCode,
    ).toBe(404);
    expect(
      (
        await app.inject({
          method: "GET",
          url: `/api/v1/investigation/hosts/${`hh_${"z".repeat(52)}`}`,
          headers: { cookie },
        })
      ).statusCode,
    ).toBe(404);
    expect(
      (await app.inject({ method: "DELETE", url: "/api/v1/operator/session", headers: { cookie } }))
        .statusCode,
    ).toBe(204);
    expect(
      (await app.inject({ method: "GET", url: "/api/v1/investigation", headers: { cookie } }))
        .statusCode,
    ).toBe(401);
    await app.close();
    expect(store.closed).toBe(true);
  });

  it("exposes liveness and database readiness", async () => {
    const store = new FakeStore();
    const app = buildApp(config, store);
    expect((await app.inject({ method: "GET", url: "/health/live" })).json()).toEqual({
      status: "ok",
    });
    expect((await app.inject({ method: "GET", url: "/health/ready" })).statusCode).toBe(200);
    store.readyStatus = false;
    expect((await app.inject({ method: "GET", url: "/health/ready" })).statusCode).toBe(503);
    await app.close();
  });

  it("enables HTTPS-only headers when secure cookies are configured", async () => {
    const app = buildApp({ ...config, cookieSecure: true }, new FakeStore());
    const response = await app.inject({ method: "GET", url: "/health/live" });
    expect(response.headers["content-security-policy"]).toContain("upgrade-insecure-requests");
    expect(response.headers["strict-transport-security"]).toContain("max-age=");
    await app.close();
  });

  it("rate limits password attempts with a contract-shaped response", async () => {
    const app = buildApp({ ...config, loginRateLimitMax: 2 }, new FakeStore());
    await app.inject({
      method: "POST",
      url: "/api/v1/operator/session",
      payload: { password: "wrong" },
    });
    await app.inject({
      method: "POST",
      url: "/api/v1/operator/session",
      payload: { password: "wrong" },
    });
    const response = await app.inject({
      method: "POST",
      url: "/api/v1/operator/session",
      payload: { password: "wrong" },
    });
    expect(response.statusCode).toBe(429);
    expect(response.json()).toMatchObject({ code: "capacity_exhausted", status: 429 });
    expect(response.headers["retry-after"]).toBeDefined();
    await app.close();
  });

  it("streams revision events to authenticated operators", async () => {
    const store = new FakeStore();
    store.events = [
      {
        revision: 9,
        collection_run_id: run.collection_run_id,
        kind: "host-observation",
        endpoint_id: observation.host.id,
      },
    ];
    const app = buildApp(config, store);
    const login = await app.inject({
      method: "POST",
      url: "/api/v1/operator/session",
      payload: { password: "operator-secret" },
    });
    const setCookie = login.headers["set-cookie"];
    const cookie = (Array.isArray(setCookie) ? setCookie[0] : setCookie)!.split(";")[0]!;
    const address = await app.listen({ host: "127.0.0.1", port: 0 });
    const controller = new AbortController();
    const response = await fetch(`${address}/api/v1/investigation/events`, {
      headers: { cookie },
      signal: controller.signal,
    });
    const chunk = await response.body!.getReader().read();
    expect(new TextDecoder().decode(chunk.value)).toContain("event: revision");
    controller.abort();
    await app.close();
  });
});
