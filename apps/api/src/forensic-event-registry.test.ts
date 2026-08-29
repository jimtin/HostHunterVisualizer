import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { defaultForensicEventRegistry } from "./forensic-event-registry.js";

const examples = resolve(
  fileURLToPath(new URL("../../../CIM_Specification/examples/", import.meta.url)),
);

describe("forensic event registry", () => {
  it("accepts canonical Security 4688 versions 0, 1, and 2", () => {
    const registry = defaultForensicEventRegistry();
    for (const name of [
      "process-start-4688-v0.v1.json",
      "process-start-4688-v1.v1.json",
      "process-start.v1.json",
    ]) {
      const event = JSON.parse(readFileSync(resolve(examples, name), "utf8"));
      expect(registry.validate(event)).toMatchObject({ ok: true });
    }
  });

  it("rejects unregistered, raw native, and version-invalid values", () => {
    const registry = defaultForensicEventRegistry();
    const event = JSON.parse(readFileSync(resolve(examples, "process-start.v1.json"), "utf8"));
    const unknown = structuredClone(event);
    unknown.hosthunter.schema.name = "user.login";
    expect(registry.validate(unknown)).toEqual({ ok: false, code: "schema_not_registered" });

    const native = structuredClone(event);
    native.process.native_pid = "0x2bc";
    expect(registry.validate(native)).toMatchObject({ ok: false, code: "schema_invalid" });

    const invalidV0 = structuredClone(event);
    invalidV0.hosthunter.source.event_version = 0;
    expect(registry.validate(invalidV0)).toMatchObject({ ok: false, code: "schema_invalid" });
  });
});
