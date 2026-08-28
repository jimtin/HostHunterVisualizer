import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Pool } from "pg";
import { beforeAll, describe, expect, it } from "vitest";
import { migrate } from "./migrate.js";
import { PostgresStore } from "./postgres-store.js";
import { type Observation, type RunRequest, StaleRun, StoreConflict } from "./types.js";

const databaseUrl = process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL;
const suite = databaseUrl ? describe : describe.skip;
const base = JSON.parse(
  readFileSync(
    resolve(
      fileURLToPath(new URL("../../../packages/contracts/examples/", import.meta.url)),
      "windows-complete.v1.json",
    ),
    "utf8",
  ),
) as Observation;
const runOne: RunRequest = {
  schema_version: "1.0.0",
  collection_run_id: "33333333-3333-4333-8333-333333333333",
  started_at: "2026-08-28T01:00:00.000Z",
  producer: { name: "HostHunter", version: "0.3.0" },
};
const runTwo: RunRequest = {
  ...runOne,
  collection_run_id: "99999999-9999-4999-8999-999999999999",
  started_at: "2026-08-28T03:00:00.000Z",
};
const bytes = (value: object) => Buffer.from(JSON.stringify(value));
const digest = (character: string) => character.repeat(64);

suite("PostgreSQL persistence", () => {
  beforeAll(async () => {
    const pool = new Pool({ connectionString: databaseUrl });
    await pool.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public");
    await pool.end();
    await migrate(databaseUrl!);
  });

  it("atomically activates, replays, prunes, and tombstones runs", async () => {
    const store = new PostgresStore(databaseUrl!);
    expect((await store.activateRun(runOne, bytes(runOne), digest("a"))).status).toBe("activated");
    expect((await store.activateRun(runOne, bytes(runOne), digest("a"))).status).toBe("replayed");
    await expect(
      store.activateRun({ ...runTwo, started_at: runOne.started_at }, bytes(runTwo), digest("b")),
    ).rejects.toBeInstanceOf(StaleRun);
    expect((await store.activateRun(runTwo, bytes(runTwo), digest("b"))).pruned_run_count).toBe(1);
    const broken = {
      ...runTwo,
      collection_run_id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",
      started_at: "2026-08-28T04:00:00.000Z",
      producer: { name: "HostHunter", version: null },
    } as unknown as RunRequest;
    await expect(store.activateRun(broken, bytes(broken), digest("9"))).rejects.toThrow();
    expect((await store.investigation()).run?.collection_run_id).toBe(runTwo.collection_run_id);
    await expect(store.activateRun(runOne, bytes(runOne), digest("a"))).rejects.toBeInstanceOf(
      StaleRun,
    );
    await expect(store.activateRun(runOne, bytes(runOne), digest("c"))).rejects.toBeInstanceOf(
      StoreConflict,
    );
    expect((await store.investigation()).hosts).toEqual([]);
    await store.close();
  });

  it("keeps last usable host facts while projecting latest failure state", async () => {
    const store = new PostgresStore(databaseUrl!);
    const usable = structuredClone(base);
    usable.hosthunter.collection_run.id = runTwo.collection_run_id;
    await store.ingestObservation(usable, bytes(usable), digest("d"));

    const unavailable = structuredClone(usable);
    unavailable.event.id = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
    unavailable["@timestamp"] = "2026-08-28T03:10:00.000Z";
    unavailable.hosthunter.collection.status = "unavailable";
    unavailable.host = { id: usable.host.id };
    unavailable.hosthunter.membership = { type: "unknown" };
    delete unavailable.hosthunter.os;
    await store.ingestObservation(unavailable, bytes(unavailable), digest("e"));
    let detail = await store.hostDetail(usable.host.id);
    expect(detail?.summary).toMatchObject({
      collection_status: "unavailable",
      hostname: "BESTLAPTOPEVER",
      membership: { type: "domain", name: "LAB" },
      os: { edition: "Professional" },
    });

    const failed = structuredClone(unavailable);
    failed.event.id = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
    failed["@timestamp"] = "2026-08-28T03:20:00.000Z";
    failed.hosthunter.collection.status = "failed";
    await store.ingestObservation(failed, bytes(failed), digest("f"));
    detail = await store.hostDetail(usable.host.id);
    expect(detail?.summary).toMatchObject({
      collection_status: "failed",
      hostname: "BESTLAPTOPEVER",
      os: { name: "Windows 11 Pro" },
    });

    const refreshed = structuredClone(usable);
    refreshed.event.id = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
    refreshed["@timestamp"] = "2026-08-28T03:30:00.000Z";
    refreshed.host.hostname = "REFRESHED";
    await store.ingestObservation(refreshed, bytes(refreshed), digest("1"));
    expect((await store.hostDetail(usable.host.id))?.summary).toMatchObject({
      collection_status: "complete",
      hostname: "REFRESHED",
    });
    await store.close();
  });

  it("creates a minimal node when the first observation failed", async () => {
    const store = new PostgresStore(databaseUrl!);
    const failed = structuredClone(base);
    failed.event.id = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
    failed.host.id = `hh_${"c".repeat(52)}`;
    failed.host = { id: failed.host.id };
    failed.hosthunter.collection_run.id = runTwo.collection_run_id;
    failed.hosthunter.collection.status = "failed";
    failed.hosthunter.membership = { type: "unknown" };
    delete failed.hosthunter.os;
    await store.ingestObservation(failed, bytes(failed), digest("2"));
    expect((await store.hostDetail(failed.host.id))?.summary).toMatchObject({
      endpoint_id: failed.host.id,
      collection_status: "failed",
      membership: { type: "unknown" },
    });
    await store.close();
  });
});
