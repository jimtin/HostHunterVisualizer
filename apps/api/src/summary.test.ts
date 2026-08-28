import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { facets, hostDetail, summarize } from "./summary.js";
import type { Observation } from "./types.js";

const observation = JSON.parse(
  readFileSync(
    resolve(
      fileURLToPath(new URL("../../../packages/contracts/examples/", import.meta.url)),
      "windows-complete.v1.json",
    ),
    "utf8",
  ),
) as Observation;

describe("host projections", () => {
  it("maps CIM facts and latest collection state without inferring membership", () => {
    const summary = summarize(observation, new Date("2026-08-30T01:02:03Z"), 60, {
      status: "failed",
      observedAt: "2026-08-30T01:02:03Z",
    });
    expect(summary).toMatchObject({
      endpoint_id: observation.host.id,
      hostname: "BESTLAPTOPEVER",
      membership: { type: "domain", name: "LAB" },
      os: { edition: "Professional", build: "26100" },
      collection_status: "failed",
      freshness: "current",
    });
    expect(hostDetail(observation, new Date("2026-08-30T02:02:03Z"), 60).summary.freshness).toBe(
      "stale",
    );
  });
  it("creates sorted facets", () => {
    const first = summarize(observation);
    const second = {
      ...first,
      membership: { type: "unknown" as const },
      os: { family: "linux" },
      collection_status: "partial" as const,
    };
    expect(facets([first, second])).toEqual({
      memberships: ["LAB", "unknown"],
      os_families: ["linux", "windows"],
      statuses: ["complete", "partial"],
    });
  });
  it("keeps absent CIM facts absent for a minimal failed observation", () => {
    const minimal = {
      "@timestamp": "2026-08-28T01:00:00Z",
      event: { id: "x", action: "host-details-collection-failed" },
      host: { id: `hh_${"c".repeat(52)}` },
      hosthunter: {
        collection_run: { id: "x" },
        collection: { status: "failed" },
        membership: { type: "unknown" },
      },
    } as Observation;
    expect(summarize(minimal, new Date("2026-08-28T01:00:01Z"))).toEqual({
      endpoint_id: minimal.host.id,
      membership: { type: "unknown" },
      os: {},
      collection_status: "failed",
      observed_at: minimal["@timestamp"],
      freshness: "current",
    });
  });
});
