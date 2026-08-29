import { useRef, useState } from "react";
import { emptyFilters } from "../filterHosts";
import { membershipKey, membershipLabel, osFamilyLabel } from "../format";
import type { HostFilters, HostSummary } from "../types";

interface FiltersProps {
  filters: HostFilters;
  hosts: HostSummary[];
  onChange: (filters: HostFilters) => void;
}

export function Filters({ filters, hosts, onChange }: FiltersProps) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const memberships = Array.from(
    new Map(
      hosts.map((host) => [membershipKey(host.membership), membershipLabel(host.membership)]),
    ).entries(),
  ).sort((a, b) => a[1].localeCompare(b[1]));
  const osFamilies = Array.from(
    new Set(hosts.map((host) => host.os.family ?? host.os.type ?? "Unknown")),
  ).sort();
  const active = Object.values(filters).some(Boolean);

  function closeFilters() {
    setOpen(false);
    triggerRef.current?.focus();
  }

  return (
    <section
      className="command-controls"
      aria-label="Host search and filters"
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) {
          event.preventDefault();
          closeFilters();
        }
      }}
    >
      <label className="search-control">
        <span className="sr-only">Search hosts</span>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="11" cy="11" r="6.5" />
          <path d="m16 16 4 4" />
        </svg>
        <input
          onChange={(event) => onChange({ ...filters, search: event.target.value })}
          placeholder="Search hosts or domains…"
          type="search"
          value={filters.search}
        />
        <kbd>/</kbd>
      </label>
      <button
        aria-label={active ? "Filters, active" : "Filters"}
        aria-expanded={open}
        aria-haspopup="dialog"
        className={`filter-trigger ${active ? "filter-trigger-active" : ""}`}
        onClick={() => setOpen((current) => !current)}
        ref={triggerRef}
        type="button"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 7h16M7 12h10M10 17h4" />
        </svg>
        Filters
        {active && <span aria-hidden="true" className="active-filter-dot" />}
      </button>
      {open && (
        <div aria-label="Host filters" className="filter-popover" role="dialog">
          <div className="filter-popover-heading">
            <div>
              <span className="section-kicker">Refine topology</span>
              <strong>Host filters</strong>
            </div>
            <button
              aria-label="Close filters"
              className="icon-button"
              onClick={closeFilters}
              type="button"
            >
              ×
            </button>
          </div>
          <label>
            <span>Membership</span>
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
            <span>Operating system</span>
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
            <span>Status</span>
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
            className="button button-secondary button-full"
            disabled={!active}
            onClick={() => onChange(emptyFilters)}
            type="button"
          >
            Clear filters
          </button>
        </div>
      )}
    </section>
  );
}
