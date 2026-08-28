import cytoscape, { type Core, type ElementDefinition } from "cytoscape";
import { useEffect, useRef } from "react";
import { hostLabel, membershipKey, membershipLabel } from "../format";
import type { HostSummary } from "../types";

interface HostGraphProps {
  hosts: HostSummary[];
  selectedId: string | null;
  onError: () => void;
  onSelect: (endpointId: string) => void;
}

function elementsFor(hosts: HostSummary[]): ElementDefinition[] {
  const groupMap = new Map<string, string>();
  for (const host of hosts)
    groupMap.set(membershipKey(host.membership), membershipLabel(host.membership));
  const groups: ElementDefinition[] = Array.from(groupMap, ([id, label]) => ({
    data: { id: `group:${id}`, label, kind: "group" },
  }));
  const nodes: ElementDefinition[] = hosts.map((host) => ({
    data: {
      id: host.endpoint_id,
      label: `${hostLabel(host)}\n${host.os.family ?? host.os.type ?? "OS unknown"}`,
      kind: "host",
      status: host.freshness === "stale" ? "stale" : host.collection_status,
    },
  }));
  const edges: ElementDefinition[] = hosts.map((host) => ({
    data: {
      id: `membership:${host.endpoint_id}`,
      source: `group:${membershipKey(host.membership)}`,
      target: host.endpoint_id,
      label: "reported membership",
    },
  }));
  return [...groups, ...nodes, ...edges];
}

export function HostGraph({ hosts, selectedId, onError, onSelect }: HostGraphProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const graphRef = useRef<Core | null>(null);
  const selectRef = useRef(onSelect);
  selectRef.current = onSelect;

  useEffect(() => {
    if (!containerRef.current) return;
    try {
      graphRef.current = cytoscape({
        container: containerRef.current,
        elements: [],
        layout: { name: "cose", animate: false, fit: true, padding: 36 },
        minZoom: 0.35,
        maxZoom: 2.5,
        style: [
          {
            selector: "node[kind = 'group']",
            style: {
              "background-color": "#152b3a",
              "border-color": "#60d4ff",
              "border-width": 2,
              color: "#d8f5ff",
              "font-size": 11,
              height: 48,
              label: "data(label)",
              shape: "round-rectangle",
              "text-valign": "center",
              width: 132,
            },
          },
          {
            selector: "node[kind = 'host']",
            style: {
              "background-color": "#183348",
              "border-color": "#6c8394",
              "border-width": 2,
              color: "#f3f8fb",
              "font-size": 10,
              height: 64,
              label: "data(label)",
              shape: "round-rectangle",
              "text-valign": "center",
              width: 138,
            },
          },
          { selector: "node[status = 'complete']", style: { "border-color": "#58d6a4" } },
          { selector: "node[status = 'partial']", style: { "border-color": "#ffc15c" } },
          { selector: "node[status = 'failed']", style: { "border-color": "#ff6b7d" } },
          { selector: "node[status = 'unavailable']", style: { "border-color": "#9baab5" } },
          { selector: "node[status = 'stale']", style: { "border-color": "#b99cff" } },
          {
            selector: "node:selected",
            style: { "border-color": "#ffffff", "border-width": 4, "overlay-opacity": 0 },
          },
          {
            selector: "edge",
            style: {
              "curve-style": "bezier",
              "line-color": "#35566c",
              opacity: 0.78,
              "target-arrow-color": "#35566c",
              "target-arrow-shape": "triangle",
              width: 1.5,
            },
          },
        ],
      });
      graphRef.current.on("tap", "node[kind = 'host']", (event) =>
        selectRef.current(event.target.id()),
      );
    } catch {
      onError();
    }
    return () => {
      graphRef.current?.destroy();
      graphRef.current = null;
    };
  }, [onError]);

  useEffect(() => {
    const graph = graphRef.current;
    if (!graph) return;
    const pan = graph.pan();
    const zoom = graph.zoom();
    graph.elements().remove();
    graph.add(elementsFor(hosts));
    graph.layout({ name: "cose", animate: false, fit: false }).run();
    graph.zoom(zoom);
    graph.pan(pan);
  }, [hosts]);

  useEffect(() => {
    const graph = graphRef.current;
    if (!graph) return;
    graph.$(":selected").unselect();
    if (selectedId) graph.getElementById(selectedId).select();
  }, [selectedId]);

  return (
    <section aria-label="Host map" className="graph-panel">
      <div className="panel-heading graph-heading">
        <div>
          <p className="eyebrow">Reported topology</p>
          <h2 id="graph-title">Host map</h2>
        </div>
        <fieldset className="legend">
          <legend className="sr-only">Collection status legend</legend>
          <span>
            <i className="status-dot status-complete" />
            Complete
          </span>
          <span>
            <i className="status-dot status-partial" />
            Partial
          </span>
          <span>
            <i className="status-dot status-failed" />
            Failed
          </span>
        </fieldset>
      </div>
      <fieldset className="map-node-proxies">
        <legend className="sr-only">Host map nodes</legend>
        {hosts.map((host) => (
          <button
            aria-pressed={selectedId === host.endpoint_id}
            className={selectedId === host.endpoint_id ? "selected" : ""}
            data-testid={`host-map-node-${host.endpoint_id}`}
            key={host.endpoint_id}
            onClick={() => onSelect(host.endpoint_id)}
            type="button"
          >
            <span
              className={`status-dot status-${host.freshness === "stale" ? "stale" : host.collection_status}`}
            />
            {hostLabel(host)}
          </button>
        ))}
      </fieldset>
      <div
        aria-label="Interactive host map. Use the synchronized endpoint panel for keyboard navigation."
        className="graph-canvas"
        ref={containerRef}
        role="img"
      />
      <p className="graph-note">Links show only explicitly reported membership metadata.</p>
    </section>
  );
}
