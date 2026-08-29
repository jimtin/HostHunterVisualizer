import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Pool } from "pg";
import { beforeAll, describe, expect, it } from "vitest";
import { migrate } from "./migrate.js";
import { PostgresStore } from "./postgres-store.js";
import {
  type Observation,
  type ProcessStartEvent,
  type RunRequest,
  StaleRun,
  StoreConflict,
} from "./types.js";

const databaseUrl = process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL;
const suite = databaseUrl ? describe : describe.skip;
const base = JSON.parse(
  readFileSync(
    resolve(
      fileURLToPath(new URL("../../../CIM_Specification/examples/", import.meta.url)),
      "windows-complete.v1.json",
    ),
    "utf8",
  ),
) as Observation;
const processStart = JSON.parse(
  readFileSync(
    resolve(
      fileURLToPath(new URL("../../../CIM_Specification/examples/", import.meta.url)),
      "process-start.v1.json",
    ),
    "utf8",
  ),
) as ProcessStartEvent;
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
    expect((await store.producerStatus()).active_collection_run_id).toBeNull();
    expect((await store.activateRun(runOne, bytes(runOne), digest("a"))).status).toBe("activated");
    expect((await store.producerStatus()).active_collection_run_id).toBe(runOne.collection_run_id);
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
    expect((await store.producerStatus()).active_collection_run_id).toBe(runTwo.collection_run_id);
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

  it("durably accepts, replays, projects, correlates, and reads process starts", async () => {
    const store = new PostgresStore(databaseUrl!);
    const parent = structuredClone(processStart);
    parent.event.id = "11111111-1111-4111-8111-111111111121";
    parent.hosthunter.collection_run.id = runTwo.collection_run_id;
    parent.hosthunter.source.record_id = "5001";
    parent["@timestamp"] = "2026-08-28T03:40:00.000Z";
    parent.process.pid = 3700;
    parent.process.name = "explorer.exe";
    parent.process.executable = "C:\\Windows\\explorer.exe";
    delete parent.process.command_line;
    parent.process.parent.pid = 800;

    expect((await store.ingestForensicEvent(parent, bytes(parent), digest("4"))).status).toBe(
      "created",
    );
    expect((await store.ingestForensicEvent(parent, bytes(parent), digest("4"))).status).toBe(
      "replayed",
    );
    await expect(
      store.ingestForensicEvent(parent, bytes(parent), digest("5")),
    ).rejects.toBeInstanceOf(StoreConflict);
    await store.close();
    const restarted = new PostgresStore(databaseUrl!);
    expect(await restarted.processPendingEvents()).toBe(1);

    const child = structuredClone(processStart);
    child.event.id = "11111111-1111-4111-8111-111111111122";
    child.hosthunter.collection_run.id = runTwo.collection_run_id;
    child.hosthunter.source.record_id = "5002";
    child["@timestamp"] = "2026-08-28T03:40:01.000Z";
    await restarted.ingestForensicEvent(child, bytes(child), digest("7"));
    const duplicateSource = structuredClone(child);
    duplicateSource.event.id = "11111111-1111-4111-8111-111111111123";
    await expect(
      restarted.ingestForensicEvent(duplicateSource, bytes(duplicateSource), digest("a")),
    ).rejects.toBeInstanceOf(StoreConflict);

    expect(await restarted.processPendingEvents()).toBe(1);
    const window = await restarted.processWindow(child.host.id, {
      limit: 200,
      search: "rundll32",
    });
    expect(window.items).toHaveLength(1);
    expect(window.items[0]).toMatchObject({
      event_id: child.event.id,
      parent_event_id: parent.event.id,
      correlation_quality: "derived",
      processing_state: "completed",
    });
    expect(window.processing).toEqual({ pending: 0, retrying: 0, failed: 0, failures: [] });
    expect(
      (await restarted.processWindow(child.host.id, { limit: 200, search: "explorer" })).items[0],
    ).toMatchObject({ event_id: parent.event.id, correlation_quality: "unresolved" });
    await restarted.close();
  });

  it("retains canonical evidence when projection reaches terminal failure", async () => {
    const eventId = "11111111-1111-4111-8111-111111111129";
    const hostId = `hh_${"d".repeat(52)}`;
    const evidence = { canonical: "preserved" };
    const pool = new Pool({ connectionString: databaseUrl });
    await pool.query(
      `INSERT INTO forensic_events(event_id,collection_run_id,endpoint_id,event_type,schema_version,occurred_at,source_provider,source_channel,source_event_code,source_event_version,source_record_id,request_sha256,request_body,document)
       VALUES($1,$2,$3,'process.start','1.0.0',now(),'Microsoft-Windows-Security-Auditing','Security','4688',2,'terminal-fixture',$4,$5,$6)`,
      [eventId, runTwo.collection_run_id, hostId, digest("8"), bytes(evidence), evidence],
    );
    await pool.end();

    const store = new PostgresStore(databaseUrl!);
    for (let attempt = 0; attempt < 5; attempt += 1) {
      expect(await store.processPendingEvents()).toBe(0);
      const retryPool = new Pool({ connectionString: databaseUrl });
      await retryPool.query("UPDATE forensic_events SET next_attempt_at=now() WHERE event_id=$1", [
        eventId,
      ]);
      await retryPool.end();
    }
    const window = await store.processWindow(hostId, { limit: 200 });
    expect(window.processing).toMatchObject({ pending: 0, retrying: 0, failed: 1 });
    expect(window.processing.failures[0]).toEqual({
      event_id: eventId,
      error_code: "projection_failed",
      evidence,
    });
    await store.close();
  });

  it("reclaims an expired processing lease after a worker restart", async () => {
    const event = structuredClone(processStart);
    event.event.id = "11111111-1111-4111-8111-111111111128";
    event.host.id = `hh_${"e".repeat(52)}`;
    event.hosthunter.collection_run.id = runTwo.collection_run_id;
    event.hosthunter.source.record_id = "expired-lease";
    const firstWorker = new PostgresStore(databaseUrl!);
    await firstWorker.ingestForensicEvent(event, bytes(event), digest("9"));
    await firstWorker.close();

    const pool = new Pool({ connectionString: databaseUrl });
    await pool.query(
      "UPDATE forensic_events SET processing_state='processing',next_attempt_at=now()-interval '1 second' WHERE event_id=$1",
      [event.event.id],
    );
    await pool.end();

    const restarted = new PostgresStore(databaseUrl!);
    expect(await restarted.processPendingEvents()).toBe(1);
    expect((await restarted.processWindow(event.host.id, { limit: 10 })).items[0]).toMatchObject({
      event_id: event.event.id,
      processing_state: "completed",
    });
    await restarted.close();
  });
});
