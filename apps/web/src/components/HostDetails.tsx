// biome-ignore-all lint/a11y/noNoninteractiveTabindex: Scrollable tab panels must be keyboard focusable.
import { forwardRef, useEffect, useRef, useState } from "react";
import {
  displayValue,
  fieldAbsence,
  formatBytes,
  formatDate,
  hostLabel,
  membershipLabel,
} from "../format";
import type { FieldResult, HostDetail } from "../types";
import { ProcessActivity } from "./ProcessActivity";

interface HostDetailsProps {
  detail: HostDetail | null;
  error: string;
  loading: boolean;
  onRetry: () => void;
  compact?: boolean;
  open?: boolean;
  onClose?: () => void;
}

interface DetailRowProps {
  label: string;
  value: unknown;
  absence?: string;
}

function DetailRow({ label, value, absence = "Not reported" }: DetailRowProps) {
  return (
    <div className="detail-row">
      <dt>{label}</dt>
      <dd className={value === undefined || value === null || value === "" ? "absent" : ""}>
        {displayValue(value, absence)}
      </dd>
    </div>
  );
}

function DetailSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="detail-section">
      <h3>{title}</h3>
      <dl>{children}</dl>
    </section>
  );
}

function resultFor(field: string, results: FieldResult[]): string {
  return fieldAbsence(field, results);
}

const CompactClose = forwardRef<HTMLButtonElement, { compact: boolean; onClose?: () => void }>(
  function CompactClose({ compact, onClose }, ref) {
    if (!compact) return null;
    return (
      <button
        aria-label="Close endpoint details"
        className="icon-button panel-close"
        onClick={onClose}
        ref={ref}
        type="button"
      >
        ×
      </button>
    );
  },
);

export function HostDetails({
  detail,
  error,
  loading,
  onRetry,
  compact = false,
  open = true,
  onClose,
}: HostDetailsProps) {
  const [tab, setTab] = useState<"overview" | "evidence" | "processes">("overview");
  const overviewTabRef = useRef<HTMLButtonElement>(null);
  const evidenceTabRef = useRef<HTMLButtonElement>(null);
  const processesTabRef = useRef<HTMLButtonElement>(null);

  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (compact && open) closeRef.current?.focus();
  }, [compact, open]);

  const panelClass = `details-panel ${compact ? "details-sheet" : ""}`;
  const panelRole = compact ? "dialog" : undefined;
  const panelHidden = compact && !open;

  if (loading) {
    return (
      <section
        aria-label="Host details"
        aria-live="polite"
        className={panelClass}
        hidden={panelHidden}
        role={panelRole}
      >
        <CompactClose compact={compact} onClose={onClose} ref={closeRef} />
        <div className="detail-skeleton">
          <span />
          <span />
          <span />
          <span />
        </div>
        <span className="sr-only">Loading host details</span>
      </section>
    );
  }
  if (error) {
    return (
      <section
        aria-label="Host details"
        className={`${panelClass} detail-placeholder`}
        hidden={panelHidden}
        role={panelRole}
      >
        <CompactClose compact={compact} onClose={onClose} ref={closeRef} />
        <div className="state-icon error" aria-hidden="true">
          !
        </div>
        <h2>Host details unavailable</h2>
        <p>{error}</p>
        <button className="button button-secondary" onClick={onRetry} type="button">
          Try again
        </button>
      </section>
    );
  }
  if (!detail) {
    return (
      <section
        aria-label="Host details"
        className={`${panelClass} detail-placeholder`}
        hidden={panelHidden}
        role={panelRole}
      >
        <CompactClose compact={compact} onClose={onClose} ref={closeRef} />
        <div className="state-icon" aria-hidden="true">
          ⌁
        </div>
        <h2>Select a host</h2>
        <p>Choose a node or use the host list to inspect its reported CIM details.</p>
      </section>
    );
  }

  const { summary, observation } = detail;
  const host = observation.host ?? {};
  const hostOs = host.os ?? {};
  const hh = observation.hosthunter ?? {};
  const collection = hh.collection ?? {};
  const results = collection.field_results ?? [];
  const membership = (hh.membership ?? summary.membership) as Record<string, unknown>;
  const os = (hh.os ?? {}) as Record<string, unknown>;
  const hardware = (hh.hardware ?? {}) as Record<string, unknown>;
  const network = (hh.network ?? {}) as {
    interfaces?: Array<{ name?: string; addresses?: string[] }>;
  };
  const boot = (hh.boot ?? {}) as Record<string, unknown>;
  const timeZone = (hh.time_zone ?? {}) as Record<string, unknown>;
  const target = (hh.target ?? {}) as Record<string, unknown>;
  const identity = (hh.identity ?? {}) as Record<string, unknown>;
  const provenance = (hh.provenance ?? {}) as Record<string, unknown>;
  const audit = (hh.audit ?? {}) as Record<string, unknown>;
  const event = observation.event ?? {};
  const agent = observation.agent ?? {};

  return (
    <section aria-label="Host details" className={panelClass} hidden={panelHidden} role={panelRole}>
      <div className="detail-title">
        <div>
          <p className="eyebrow">Selected endpoint</p>
          <h2 id="details-title" title={hostLabel(summary)}>
            {hostLabel(summary)}
          </h2>
          <p title={summary.endpoint_id}>{summary.endpoint_id}</p>
        </div>
        <span
          className={`status-pill status-${summary.freshness === "stale" ? "stale" : summary.collection_status}`}
        >
          {summary.freshness === "stale" ? "Stale" : summary.collection_status}
        </span>
        <CompactClose compact={compact} onClose={onClose} ref={closeRef} />
      </div>

      <div aria-label="Endpoint detail views" className="detail-tabs" role="tablist">
        <button
          aria-controls="overview-panel"
          aria-selected={tab === "overview"}
          id="overview-tab"
          onClick={() => setTab("overview")}
          onKeyDown={(event) => {
            if (event.key === "ArrowRight") {
              setTab("evidence");
              evidenceTabRef.current?.focus();
            }
          }}
          ref={overviewTabRef}
          role="tab"
          tabIndex={tab === "overview" ? 0 : -1}
          type="button"
        >
          Overview
        </button>
        <button
          aria-controls="evidence-panel"
          aria-selected={tab === "evidence"}
          id="evidence-tab"
          onClick={() => setTab("evidence")}
          onKeyDown={(event) => {
            if (event.key === "ArrowLeft") {
              setTab("overview");
              overviewTabRef.current?.focus();
            } else if (event.key === "ArrowRight") {
              setTab("processes");
              processesTabRef.current?.focus();
            }
          }}
          ref={evidenceTabRef}
          role="tab"
          tabIndex={tab === "evidence" ? 0 : -1}
          type="button"
        >
          Evidence
        </button>
        <button
          aria-controls="processes-panel"
          aria-selected={tab === "processes"}
          id="processes-tab"
          onClick={() => setTab("processes")}
          onKeyDown={(event) => {
            if (event.key === "ArrowLeft") {
              setTab("evidence");
              evidenceTabRef.current?.focus();
            }
          }}
          ref={processesTabRef}
          role="tab"
          tabIndex={tab === "processes" ? 0 : -1}
          type="button"
        >
          Processes
        </button>
      </div>

      <div
        aria-labelledby="overview-tab"
        className="detail-scroll detail-tab-panel"
        hidden={tab !== "overview"}
        id="overview-panel"
        role="tabpanel"
        tabIndex={0}
      >
        <div className="truth-strip">
          <span>Observed</span>
          <strong>{formatDate(summary.observed_at)}</strong>
          <span>{membershipLabel(summary.membership)}</span>
        </div>

        <DetailSection title="Host identity">
          <DetailRow label="Stable endpoint ID" value={host.id ?? summary.endpoint_id} />
          <DetailRow
            label="Hostname"
            value={host.hostname ?? summary.hostname}
            absence={resultFor("host.hostname", results)}
          />
          <DetailRow
            label="FQDN"
            value={host.name ?? summary.fqdn}
            absence={resultFor("host.name", results)}
          />
          <DetailRow
            label="Architecture"
            value={host.architecture}
            absence={resultFor("host.architecture", results)}
          />
          <DetailRow label="IP addresses" value={host.ip} absence={resultFor("host.ip", results)} />
          <DetailRow label="Identity strategy" value={identity.strategy} />
          <DetailRow label="Identity match" value={identity.match_status} />
        </DetailSection>

        <DetailSection title="Membership">
          <DetailRow
            label="Type"
            value={membership.type}
            absence={resultFor("hosthunter.membership.type", results)}
          />
          <DetailRow
            label="Name"
            value={membership.name}
            absence={resultFor("hosthunter.membership.name", results)}
          />
          <DetailRow
            label="Directory role"
            value={membership.directory_role}
            absence={resultFor("hosthunter.membership.directory_role", results)}
          />
        </DetailSection>

        <DetailSection title="Operating system">
          <DetailRow
            label="Type"
            value={hostOs.type ?? summary.os.type}
            absence={resultFor("host.os.type", results)}
          />
          <DetailRow
            label="Family"
            value={hostOs.family ?? summary.os.family}
            absence={resultFor("host.os.family", results)}
          />
          <DetailRow
            label="Name"
            value={hostOs.name ?? summary.os.name}
            absence={resultFor("host.os.name", results)}
          />
          <DetailRow
            label="Full description"
            value={hostOs.full ?? summary.os.full}
            absence={resultFor("host.os.full", results)}
          />
          <DetailRow
            label="Version"
            value={hostOs.version ?? summary.os.version}
            absence={resultFor("host.os.version", results)}
          />
          <DetailRow label="Platform" value={hostOs.platform} />
          <DetailRow label="Kernel" value={hostOs.kernel} />
          <DetailRow
            label="Edition"
            value={os.edition ?? summary.os.edition}
            absence={resultFor("hosthunter.os.edition", results)}
          />
          <DetailRow
            label="Build"
            value={os.build ?? summary.os.build}
            absence={resultFor("hosthunter.os.build", results)}
          />
        </DetailSection>

        <DetailSection title="Hardware">
          <DetailRow
            label="Manufacturer"
            value={hardware.manufacturer}
            absence={resultFor("hosthunter.hardware.manufacturer", results)}
          />
          <DetailRow
            label="Model"
            value={hardware.model}
            absence={resultFor("hosthunter.hardware.model", results)}
          />
          <DetailRow
            label="Logical processors"
            value={hardware.logical_processor_count}
            absence={resultFor("hosthunter.hardware.logical_processor_count", results)}
          />
          <DetailRow
            label="Total memory"
            value={formatBytes(hardware.total_memory_bytes)}
            absence={resultFor("hosthunter.hardware.total_memory_bytes", results)}
          />
          <DetailRow
            label="Last boot"
            value={boot.time ? formatDate(String(boot.time)) : undefined}
            absence={resultFor("hosthunter.boot.time", results)}
          />
        </DetailSection>

        <DetailSection title="Network and time">
          <DetailRow
            label="Interfaces"
            value={network.interfaces
              ?.map((item) => `${item.name ?? "Unnamed"}: ${(item.addresses ?? []).join(", ")}`)
              .join(" · ")}
            absence={resultFor("hosthunter.network.interfaces", results)}
          />
          <DetailRow
            label="Time zone"
            value={timeZone.id}
            absence={resultFor("hosthunter.time_zone.id", results)}
          />
          <DetailRow
            label="UTC offset (seconds)"
            value={timeZone.utc_offset_seconds}
            absence={resultFor("hosthunter.time_zone.utc_offset_seconds", results)}
          />
        </DetailSection>
      </div>

      <div
        aria-labelledby="evidence-tab"
        className="detail-scroll detail-tab-panel"
        hidden={tab !== "evidence"}
        id="evidence-panel"
        role="tabpanel"
        tabIndex={0}
      >
        <DetailSection title="Collection target">
          <DetailRow label="Target name" value={target.name} />
          <DetailRow label="Connection address" value={target.connection_address} />
          <DetailRow label="Port" value={target.port} />
          <DetailRow
            label="Collection status"
            value={collection.status ?? summary.collection_status}
          />
          <DetailRow
            label="Last successful connection"
            value={
              collection.last_successful_connection_at
                ? formatDate(String(collection.last_successful_connection_at))
                : undefined
            }
          />
        </DetailSection>

        <DetailSection title="Provenance">
          <DetailRow label="Engine operation" value={provenance.engine_operation} />
          <DetailRow label="Transport" value={provenance.transport} />
          <DetailRow label="Controller platform" value={provenance.controller_platform} />
          <DetailRow label="Source methods" value={provenance.source_methods} />
          <DetailRow label="Agent" value={agent.name} />
          <DetailRow label="Agent version" value={agent.version} />
          <DetailRow label="Event ID" value={event.id} />
          <DetailRow
            label="Event created"
            value={
              event.created
                ? formatDate(String(event.created))
                : observation["@timestamp"]
                  ? formatDate(observation["@timestamp"])
                  : undefined
            }
          />
          <DetailRow label="Batch ID" value={audit.batch_id} />
          <DetailRow label="Invocation ID" value={audit.invocation_id} />
        </DetailSection>

        <section className="detail-section field-results">
          <h3>Field-level evidence</h3>
          {results.length ? (
            <ul>
              {results.map((result) => (
                <li key={result.field}>
                  <strong>{result.field}</strong>
                  <span className={`result-status result-${result.status}`}>
                    {result.status.replaceAll("_", " ")}
                  </span>
                  <small>
                    {result.source_method}
                    {result.observed_at ? ` · ${formatDate(result.observed_at)}` : ""}
                  </small>
                  {result.detail && <p>{result.detail}</p>}
                </li>
              ))}
            </ul>
          ) : (
            <p className="absent">No field-level results were reported.</p>
          )}
        </section>
      </div>
      <div
        aria-labelledby="processes-tab"
        className="detail-scroll detail-tab-panel process-tab-panel"
        hidden={tab !== "processes"}
        id="processes-panel"
        role="tabpanel"
        tabIndex={0}
      >
        {tab === "processes" && <ProcessActivity endpointId={summary.endpoint_id} />}
      </div>
    </section>
  );
}
