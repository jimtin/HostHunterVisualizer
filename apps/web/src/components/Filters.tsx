import { emptyFilters } from "../filterHosts";
import { membershipKey, membershipLabel, osFamilyLabel } from "../format";
import type { HostFilters, HostSummary } from "../types";

interface FiltersProps {
  filters: HostFilters;
  hosts: HostSummary[];
  onChange: (filters: HostFilters) => void;
}

export function Filters({ filters, hosts, onChange }: FiltersProps) {
  const memberships = Array.from(
    new Map(
      hosts.map((host) => [membershipKey(host.membership), membershipLabel(host.membership)]),
    ).entries(),
  ).sort((a, b) => a[1].localeCompare(b[1]));
  const osFamilies = Array.from(
    new Set(hosts.map((host) => host.os.family ?? host.os.type ?? "Unknown")),
  ).sort();
  const active = Object.values(filters).some(Boolean);

  return (
    <section className="filters" aria-label="Host filters">
      <label className="search-control">
        <span className="sr-only">Search hosts</span>
        <span aria-hidden="true">⌕</span>
        <input
          onChange={(event) => onChange({ ...filters, search: event.target.value })}
          placeholder="Search hostname, FQDN or endpoint ID"
          type="search"
          value={filters.search}
        />
      </label>
      <label>
        <span className="sr-only">Filter by membership</span>
        <select
          aria-label="Membership"
          onChange={(event) => onChange({ ...filters, membership: event.target.value })}
          value={filters.membership}
        >
          <option value="">All memberships</option>
          {memberships.map(([value, label]) => (
            <option key={value} value={value}>
              {value === "unknown:unknown" ? "Unknown" : label}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span className="sr-only">Filter by operating system</span>
        <select
          aria-label="Operating system"
          onChange={(event) => onChange({ ...filters, os: event.target.value })}
          value={filters.os}
        >
          <option value="">All operating systems</option>
          {osFamilies.map((os) => (
            <option key={os} value={os}>
              {osFamilyLabel(os)}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span className="sr-only">Filter by collection status</span>
        <select
          aria-label="Status"
          onChange={(event) => onChange({ ...filters, status: event.target.value })}
          value={filters.status}
        >
          <option value="">All statuses</option>
          <option value="complete">Complete</option>
          <option value="partial">Partial</option>
          <option value="unavailable">Unavailable</option>
          <option value="failed">Failed</option>
          <option value="stale">Stale</option>
        </select>
      </label>
      <button
        className="button button-ghost"
        disabled={!active}
        onClick={() => onChange(emptyFilters)}
        type="button"
      >
        Clear filters
      </button>
    </section>
  );
}
