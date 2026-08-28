import { formatDate, hostLabel, membershipLabel } from "../format";
import type { HostSummary } from "../types";

interface HostListProps {
  hosts: HostSummary[];
  selectedId: string | null;
  total: number;
  onSelect: (endpointId: string) => void;
}

export function HostList({ hosts, selectedId, total, onSelect }: HostListProps) {
  return (
    <section aria-label="Host list" className="host-list-panel">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">Endpoints</p>
          <h2 id="host-list-title">Host list</h2>
        </div>
        <span
          aria-label={`${hosts.length} of ${total} hosts shown`}
          className="count-badge"
          role="status"
        >
          {hosts.length}/{total}
        </span>
      </div>
      {hosts.length === 0 ? (
        <div className="compact-empty">
          <strong>No hosts match</strong>
          <span>Adjust or clear the active filters.</span>
        </div>
      ) : (
        <ul className="host-list" aria-label="Hosts">
          {hosts.map((host) => {
            const selected = selectedId === host.endpoint_id;
            return (
              <li key={host.endpoint_id}>
                <button
                  aria-current={selected ? "true" : undefined}
                  className={`host-row ${selected ? "selected" : ""}`}
                  onClick={() => onSelect(host.endpoint_id)}
                  type="button"
                >
                  <span
                    className={`status-dot status-${host.freshness === "stale" ? "stale" : host.collection_status}`}
                  />
                  <span className="host-row-main">
                    <strong title={hostLabel(host)}>{hostLabel(host)}</strong>
                    <span title={membershipLabel(host.membership)}>
                      {membershipLabel(host.membership)}
                    </span>
                    <small>{formatDate(host.observed_at)}</small>
                  </span>
                  <span aria-hidden="true" className="row-arrow">
                    ›
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
