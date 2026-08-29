import { useEffect, useRef } from "react";
import { formatDate, hostLabel, membershipLabel } from "../format";
import type { HostSummary } from "../types";

interface HostListProps {
  hosts: HostSummary[];
  selectedId: string | null;
  total: number;
  onSelect: (endpointId: string) => void;
  compact?: boolean;
  open?: boolean;
  onClose?: () => void;
  onViewAll?: () => void;
}

export function HostList({
  hosts,
  selectedId,
  total,
  onSelect,
  compact = false,
  open = true,
  onClose,
  onViewAll,
}: HostListProps) {
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (compact && open) closeRef.current?.focus();
  }, [compact, open]);

  return (
    <section
      aria-label={compact ? "Host roster" : "Host list"}
      className={`host-list-panel ${compact ? "host-list-drawer" : ""}`}
      hidden={compact && !open}
      role={compact ? "dialog" : undefined}
    >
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
        {compact && (
          <button
            aria-label="Close host roster"
            className="icon-button panel-close"
            onClick={onClose}
            ref={closeRef}
            type="button"
          >
            ×
          </button>
        )}
      </div>
      {hosts.length === 0 ? (
        <div className="compact-empty">
          <strong>No hosts match</strong>
          <span>Adjust or clear the active filters.</span>
          {onViewAll && (
            <button className="button button-secondary" onClick={onViewAll} type="button">
              View all hosts
            </button>
          )}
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
