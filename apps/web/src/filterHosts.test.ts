import { describe, expect, it } from "vitest";
import { emptyFilters, filterHosts } from "./filterHosts";
import { host } from "./test/fixtures";

const stale = {
  ...host,
  endpoint_id: "stale",
  hostname: "LINUX-01",
  fqdn: undefined,
  membership: { type: "unknown" as const },
  os: { type: "linux" },
  freshness: "stale" as const,
};

describe("filterHosts", () => {
  it("returns all hosts without filters", () =>
    expect(filterHosts([host, stale], emptyFilters)).toHaveLength(2));
  it("searches stable identifiers and reported labels", () => {
    expect(filterHosts([host, stale], { ...emptyFilters, search: "example.test" })).toEqual([host]);
    expect(filterHosts([host, stale], { ...emptyFilters, search: "stale" })).toEqual([stale]);
  });
  it("combines membership, OS, status and freshness filters", () => {
    expect(
      filterHosts([host, stale], {
        ...emptyFilters,
        membership: "domain:example.test",
        os: "Windows",
        status: "complete",
      }),
    ).toEqual([host]);
    expect(filterHosts([host, stale], { ...emptyFilters, status: "stale" })).toEqual([stale]);
    expect(filterHosts([host, stale], { ...emptyFilters, os: "missing" })).toEqual([]);
  });
});
