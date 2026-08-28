import { hostLabel, membershipKey } from "./format";
import type { HostFilters, HostSummary } from "./types";

export const emptyFilters: HostFilters = { search: "", membership: "", os: "", status: "" };

export function filterHosts(hosts: HostSummary[], filters: HostFilters): HostSummary[] {
  const query = filters.search.trim().toLocaleLowerCase();
  return hosts.filter((host) => {
    const searchable = [hostLabel(host), host.fqdn, host.endpoint_id, host.membership.name]
      .filter(Boolean)
      .join(" ")
      .toLocaleLowerCase();
    const status = host.freshness === "stale" ? "stale" : host.collection_status;
    return (
      (!query || searchable.includes(query)) &&
      (!filters.membership || membershipKey(host.membership) === filters.membership) &&
      (!filters.os || (host.os.family ?? host.os.type ?? "unknown") === filters.os) &&
      (!filters.status || status === filters.status)
    );
  });
}
