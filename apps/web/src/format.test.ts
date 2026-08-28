import { describe, expect, it } from "vitest";
import {
  displayValue,
  fieldAbsence,
  formatBytes,
  formatDate,
  hostLabel,
  membershipKey,
  membershipLabel,
  osFamilyLabel,
} from "./format";
import { host } from "./test/fixtures";

describe("format helpers", () => {
  it("formats observed values without executing or interpreting content", () => {
    expect(displayValue(null)).toBe("Not reported");
    expect(displayValue("")).toBe("Not reported");
    expect(displayValue([], "Unknown")).toBe("Unknown");
    expect(displayValue(["<script>", "safe"])).toBe("<script>, safe");
    expect(displayValue(true)).toBe("Yes");
    expect(displayValue(false)).toBe("No");
    expect(displayValue(12)).toBe("12");
  });

  it("formats time and byte values truthfully", () => {
    expect(formatDate()).toBe("Not reported");
    expect(formatDate("not-a-date")).toBe("Invalid timestamp");
    expect(formatDate("2026-08-28T01:02:03Z")).not.toContain("Invalid");
    expect(formatBytes(undefined)).toBe("Not reported");
    expect(formatBytes(0)).toBe("0");
    expect(formatBytes(1024)).toBe("1 KiB");
    expect(formatBytes(1099511627776)).toBe("1.0 TiB");
  });

  it("presents canonical operating-system family names", () => {
    expect(osFamilyLabel("linux")).toBe("Linux");
    expect(osFamilyLabel("WINDOWS")).toBe("Windows");
    expect(osFamilyLabel("FreeBSD")).toBe("FreeBSD");
  });

  it("labels only explicit membership data", () => {
    expect(membershipLabel(host.membership)).toBe("Domain · example.test");
    expect(membershipLabel({ type: "domain" })).toBe("Domain · Unknown");
    expect(membershipLabel({ type: "workgroup", name: "LAB" })).toBe("Workgroup · LAB");
    expect(membershipLabel({ type: "none" })).toBe("No reported membership");
    expect(membershipLabel({ type: "unknown" })).toBe("Unknown membership");
    expect(membershipKey({ type: "domain", name: "EXAMPLE.TEST" })).toBe("domain:example.test");
    expect(membershipKey({ type: "unknown" })).toBe("unknown:unknown");
  });

  it("falls back through safe host labels and field evidence", () => {
    expect(hostLabel(host)).toBe("FIN-WS01");
    expect(hostLabel({ ...host, hostname: undefined })).toBe(host.fqdn);
    expect(hostLabel({ ...host, hostname: undefined, fqdn: undefined })).toBe(host.endpoint_id);
    expect(fieldAbsence("host.name")).toBe("Not reported");
    expect(
      fieldAbsence("host.name", [
        { field: "host.name", status: "unsupported", source_method: "x" },
      ]),
    ).toBe("Unsupported");
    expect(
      fieldAbsence("host.name", [
        { field: "host.name", status: "collection_failed", source_method: "x" },
      ]),
    ).toBe("Collection failed");
    expect(
      fieldAbsence("host.name", [{ field: "host.name", status: "unexpected", source_method: "x" }]),
    ).toBe("Not reported");
  });
});
