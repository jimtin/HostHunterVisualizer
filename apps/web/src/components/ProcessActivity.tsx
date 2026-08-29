import { useEffect, useMemo, useRef, useState } from "react";
import { api } from "../api";
import { formatDate } from "../format";
import type { ProcessStartItem, ProcessWindowResponse } from "../types";

export function toIsoFilter(value: string): string | undefined {
  if (!value) return undefined;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed.toISOString();
}

export function ProcessActivity({ endpointId }: { endpointId: string }) {
  const [items, setItems] = useState<ProcessStartItem[]>([]);
  const [processing, setProcessing] = useState<ProcessWindowResponse["processing"]>({
    pending: 0,
    retrying: 0,
    failed: 0,
    failures: [],
  });
  const [hasMore, setHasMore] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [visualizationError, setVisualizationError] = useState(false);
  const [revision, setRevision] = useState(0);
  const graphRef = useRef<HTMLDivElement>(null);
  const timelineRef = useRef<HTMLDivElement>(null);
  const selected = useMemo(
    () => items.find((item) => item.event_id === selectedId) ?? null,
    [items, selectedId],
  );

  useEffect(() => {
    void revision;
    let active = true;
    setLoading(true);
    api
      .getProcesses(endpointId, {
        ...(search ? { search } : {}),
        ...(toIsoFilter(from) ? { from: toIsoFilter(from) } : {}),
        ...(toIsoFilter(to) ? { to: toIsoFilter(to) } : {}),
      })
      .then((response) => {
        if (!active) return;
        setItems(response.items);
        setProcessing(response.processing);
        setHasMore(response.has_more);
        setSelectedId((current) =>
          current && response.items.some((item) => item.event_id === current)
            ? current
            : (response.items[0]?.event_id ?? null),
        );
        setError("");
      })
      .catch(
        (reason: unknown) =>
          active &&
          setError(
            reason instanceof Error ? reason.message : "Process activity could not be loaded.",
          ),
      )
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [endpointId, from, revision, search, to]);

  useEffect(() => {
    if (processing.pending === 0 && processing.retrying === 0) return;
    const timer = window.setTimeout(() => setRevision((value) => value + 1), 1_000);
    return () => window.clearTimeout(timer);
  }, [processing.pending, processing.retrying]);

  useEffect(() => {
    if (!graphRef.current || !timelineRef.current || items.length === 0) return;
    let disposed = false;
    let destroy = () => undefined;
    setVisualizationError(false);
    void Promise.all([import("cytoscape"), import("echarts")])
      .then(([cytoscapeModule, echarts]) => {
        if (disposed || !graphRef.current || !timelineRef.current) return;
        const graph = cytoscapeModule.default({
          container: graphRef.current,
          elements: [
            ...items.map((item) => ({
              data: { id: item.event_id, label: `${item.name}\nPID ${item.pid}` },
            })),
            ...items
              .filter(
                (item) =>
                  item.parent_event_id &&
                  items.some((candidate) => candidate.event_id === item.parent_event_id),
              )
              .map((item) => ({
                data: {
                  id: `edge:${item.event_id}`,
                  source: item.parent_event_id,
                  target: item.event_id,
                },
              })),
          ],
          layout: {
            name: "breadthfirst",
            directed: true,
            padding: 48,
            spacingFactor: 1.4,
            nodeDimensionsIncludeLabels: true,
          },
          minZoom: 0.2,
          maxZoom: 4,
          style: [
            {
              selector: "node",
              style: {
                shape: "ellipse",
                width: 54,
                height: 54,
                "background-color": "#ff3d8d",
                "border-color": "#7cf7d4",
                "border-width": 3,
                label: "data(label)",
                "text-valign": "bottom",
                "text-margin-y": 12,
                color: "#f7fbff",
                "font-size": 10,
                "text-background-color": "#09111f",
                "text-background-opacity": 0.92,
                "text-background-padding": "4px",
                "text-wrap": "wrap",
                "text-max-width": "130px",
              },
            },
            {
              selector: "edge",
              style: {
                width: 2,
                "line-color": "#52617a",
                "target-arrow-color": "#7cf7d4",
                "target-arrow-shape": "triangle",
                "curve-style": "bezier",
              },
            },
            { selector: ":selected", style: { "border-color": "#ffcb69", "border-width": 5 } },
            { selector: "node.labels-hidden", style: { label: "" } },
          ],
        });
        graph.on("tap", "node", (event) => setSelectedId(event.target.id()));
        const syncLabelVisibility = () => {
          graph.nodes().toggleClass("labels-hidden", graph.zoom() < 0.7);
        };
        graph.on("zoom", syncLabelVisibility);
        syncLabelVisibility();
        if (selectedId) graph.getElementById(selectedId).select();
        const chart = echarts.init(timelineRef.current, undefined, { renderer: "canvas" });
        chart.setOption({
          backgroundColor: "transparent",
          grid: { left: 110, right: 24, top: 18, bottom: 34 },
          xAxis: {
            type: "time",
            axisLabel: { color: "#93a4bb" },
            axisLine: { lineStyle: { color: "#344258" } },
          },
          yAxis: {
            type: "category",
            data: items.map((item) => item.name),
            axisLabel: { color: "#cbd5e1", width: 96, overflow: "truncate" },
          },
          series: [
            {
              type: "scatter",
              symbolSize: 13,
              itemStyle: { color: "#7cf7d4" },
              data: items.map((item, index) => [item.occurred_at, index, item.event_id]),
            },
          ],
          tooltip: { trigger: "item" },
        });
        chart.on("click", (event) => {
          const value = event.value as unknown[] | undefined;
          if (typeof value?.[2] === "string") setSelectedId(value[2]);
        });
        const resize = () => {
          graph.resize();
          chart.resize();
        };
        window.addEventListener("resize", resize);
        destroy = () => {
          window.removeEventListener("resize", resize);
          graph.destroy();
          chart.dispose();
        };
      })
      .catch(() => {
        if (!disposed) setVisualizationError(true);
      });
    return () => {
      disposed = true;
      destroy();
    };
  }, [items, selectedId]);

  return (
    <section aria-label="Process activity" className="process-workspace">
      <form className="process-filters" onSubmit={(event) => event.preventDefault()}>
        <label>
          Search processes
          <input
            aria-label="Search processes"
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Name, path, or command line"
            type="search"
            value={search}
          />
        </label>
        <label>
          From
          <input
            aria-label="Process start from"
            onChange={(event) => setFrom(event.target.value)}
            type="datetime-local"
            value={from}
          />
        </label>
        <label>
          To
          <input
            aria-label="Process start to"
            onChange={(event) => setTo(event.target.value)}
            type="datetime-local"
            value={to}
          />
        </label>
        <button
          className="button button-secondary"
          onClick={() => setRevision((value) => value + 1)}
          type="button"
        >
          Refresh
        </button>
      </form>
      {(processing.pending > 0 || processing.retrying > 0) && (
        <p className="process-processing" role="status">
          {processing.pending} event{processing.pending === 1 ? "" : "s"} awaiting projection
          {processing.retrying > 0 ? `; ${processing.retrying} scheduled for retry` : ""}.
        </p>
      )}
      {processing.failed > 0 && (
        <details className="process-failures">
          <summary>
            {processing.failed} process event{processing.failed === 1 ? "" : "s"} could not be
            projected
          </summary>
          <p>The canonical evidence remains preserved for inspection.</p>
          {processing.failures.map((failure) => (
            <article key={failure.event_id}>
              <strong>{failure.error_code}</strong>
              <code>{failure.event_id}</code>
              <pre>{JSON.stringify(failure.evidence, null, 2)}</pre>
            </article>
          ))}
        </details>
      )}
      {hasMore && (
        <p className="process-result-limit" role="status">
          Showing the newest {items.length} matching process starts. Narrow the time window or
          search to inspect older results.
        </p>
      )}
      {visualizationError && (
        <p className="process-visualization-warning" role="alert">
          The visual canvases could not be rendered. The complete semantic process list and
          canonical evidence remain available below.
        </p>
      )}
      {loading ? (
        <p role="status">Loading process activity…</p>
      ) : error ? (
        <div className="process-error" role="alert">
          <strong>Process activity unavailable.</strong>
          <span>{error}</span>
          <button
            className="button button-secondary"
            onClick={() => setRevision((value) => value + 1)}
            type="button"
          >
            Try again
          </button>
        </div>
      ) : items.length === 0 ? (
        <p className="process-empty">No process starts match this host and time window.</p>
      ) : (
        <div className="process-grid">
          <div>
            <h3>Process ancestry</h3>
            <div
              aria-label="Interactive process ancestry canvas"
              className="process-graph"
              ref={graphRef}
              role="application"
            />
          </div>
          <div>
            <h3>Start timeline</h3>
            <div
              aria-label="Process start timeline"
              className="process-timeline"
              ref={timelineRef}
              role="img"
            />
          </div>
          <div className="process-list">
            <h3>Process starts</h3>
            <ul>
              {items.map((item) => (
                <li key={item.event_id}>
                  <button
                    aria-current={item.event_id === selectedId ? "true" : undefined}
                    onClick={() => setSelectedId(item.event_id)}
                    type="button"
                  >
                    <span>{item.name}</span>
                    <small>
                      PID {item.pid} · {formatDate(item.occurred_at)}
                    </small>
                    <em>{item.correlation_quality}</em>
                  </button>
                </li>
              ))}
            </ul>
          </div>
          <div className="process-evidence">
            <h3>Canonical CIM evidence</h3>
            {selected ? (
              <>
                <dl>
                  <div>
                    <dt>Executable</dt>
                    <dd>{selected.executable}</dd>
                  </div>
                  <div>
                    <dt>Command line</dt>
                    <dd>{selected.command_line ?? "Not present in source event"}</dd>
                  </div>
                  <div>
                    <dt>Parent PID</dt>
                    <dd>{selected.parent_pid}</dd>
                  </div>
                  <div>
                    <dt>Relationship</dt>
                    <dd>{selected.correlation_quality}</dd>
                  </div>
                </dl>
                <pre>{JSON.stringify(selected.evidence, null, 2)}</pre>
              </>
            ) : (
              <p>Select a process start.</p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
