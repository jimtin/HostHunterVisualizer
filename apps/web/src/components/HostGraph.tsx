// biome-ignore-all lint/a11y/noNoninteractiveTabindex: The interactive Cytoscape viewport requires keyboard focus for scoped shortcuts.
import cytoscape, { type Core, type ElementDefinition, type NodeSingular } from "cytoscape";
import { useCallback, useEffect, useRef, useState } from "react";
import { hostLabel, membershipKey, membershipLabel } from "../format";
import {
  collidingTopologyLabels,
  type TopologyLabelGeometry,
  type TopologyLabelTier,
  topologyLabel,
  topologyLabelTier,
} from "../topologyLabels";
import {
  MAX_TOPOLOGY_ZOOM,
  MIN_TOPOLOGY_ZOOM,
  needsInitialTopologyFit,
  steppedTopologyZoom,
  topologyShortcutFor,
  topologyZoomPercent,
} from "../topologyViewport";
import type { HostSummary } from "../types";

interface HostGraphProps {
  hosts: HostSummary[];
  missionId: string;
  selectedId: string | null;
  onError: () => void;
  onSelect: (endpointId: string) => void;
}

interface HostPlacement {
  groupKey: string;
  order: number;
}

const GROUP_COLUMNS = 2;
const GROUP_WIDTH = 430;
const GROUP_HEIGHT = 340;
const HOST_COLUMN_WIDTH = 158;
const HOST_ROW_HEIGHT = 138;

function statusFor(host: HostSummary): string {
  return host.freshness === "stale" ? "stale" : host.collection_status;
}

export function topologyElements(
  hosts: HostSummary[],
  placements: Map<string, HostPlacement>,
  groupOrder: Map<string, number>,
): ElementDefinition[] {
  const groups = new Map<string, string>();
  for (const host of hosts) {
    const key = membershipKey(host.membership);
    groups.set(key, membershipLabel(host.membership));
    if (!groupOrder.has(key)) groupOrder.set(key, groupOrder.size);
    const existing = placements.get(host.endpoint_id);
    if (!existing || existing.groupKey !== key) {
      const nextOrder = Array.from(placements.values()).filter(
        (placement) => placement.groupKey === key,
      ).length;
      placements.set(host.endpoint_id, { groupKey: key, order: nextOrder });
    }
  }

  const groupElements: ElementDefinition[] = Array.from(groups, ([key, label]) => ({
    data: { id: `group:${key}`, kind: "group", label },
  }));

  const hostElements: ElementDefinition[] = hosts.map((host) => {
    const key = membershipKey(host.membership);
    const groupIndex = groupOrder.get(key) ?? 0;
    const placement = placements.get(host.endpoint_id) ?? { groupKey: key, order: 0 };
    const groupColumn = groupIndex % GROUP_COLUMNS;
    const groupRow = Math.floor(groupIndex / GROUP_COLUMNS);
    const hostColumn = placement.order % 3;
    const hostRow = Math.floor(placement.order / 3);
    return {
      data: {
        id: host.endpoint_id,
        kind: "host",
        hostname: hostLabel(host),
        os: host.os.family ?? host.os.type ?? "OS unknown",
        displayLabel: topologyLabel(
          hostLabel(host),
          host.os.family ?? host.os.type ?? "OS unknown",
          "rich",
        ),
        parent: `group:${key}`,
        status: statusFor(host),
      },
      position: {
        x: groupColumn * GROUP_WIDTH + hostColumn * HOST_COLUMN_WIDTH + 120,
        y: groupRow * GROUP_HEIGHT + hostRow * HOST_ROW_HEIGHT + 120,
      },
    };
  });

  return [...groupElements, ...hostElements];
}

function topologyStyle(): cytoscape.StylesheetStyle[] {
  return [
    {
      selector: "node[kind = 'group']",
      style: {
        "background-color": "#0d0d20",
        "background-opacity": 0.4,
        "border-color": "#bfff00",
        "border-opacity": 0.34,
        "border-style": "dashed",
        "border-width": 1.5,
        "compound-sizing-wrt-labels": "include",
        color: "#d4ff33",
        "font-family": "Outfit, Avenir Next, Avenir, Segoe UI, sans-serif",
        "font-size": 11,
        "font-weight": 700,
        label: "data(label)",
        padding: "42px",
        shape: "roundrectangle",
        "text-background-color": "#050510",
        "text-background-opacity": 1,
        "text-background-padding": "7px",
        "text-background-shape": "roundrectangle",
        "text-margin-y": -14,
        "text-valign": "top",
      },
    },
    {
      selector: "node[kind = 'host']",
      style: {
        "background-color": "#0d0d20",
        "border-color": "#bfff00",
        "border-width": 2,
        color: "#ffffff",
        "font-family": "Outfit, Avenir Next, Avenir, Segoe UI, sans-serif",
        "font-size": 10,
        "font-weight": 700,
        height: 72,
        label: "data(displayLabel)",
        "min-zoomed-font-size": 0,
        shape: "ellipse",
        "text-background-color": "#050510",
        "text-background-opacity": 0.96,
        "text-background-padding": "6px",
        "text-background-shape": "roundrectangle",
        "text-border-color": "#ffffff",
        "text-border-opacity": 0.12,
        "text-border-width": 1,
        "text-margin-y": 14,
        "text-max-width": "132px",
        "text-overflow-wrap": "anywhere",
        "text-valign": "bottom",
        "text-wrap": "wrap",
        width: 72,
      },
    },
    { selector: "node[status = 'partial']", style: { "border-color": "#fbbf24" } },
    { selector: "node[status = 'failed']", style: { "border-color": "#ff5c5c" } },
    { selector: "node[status = 'unavailable']", style: { "border-color": "#98a1ad" } },
    {
      selector: "node[status = 'stale']",
      style: { "border-color": "#fbbf24", "border-style": "dashed" },
    },
    {
      selector: "node:selected",
      style: {
        "border-color": "#d4ff33",
        "border-width": 4,
        "outline-color": "#ffffff",
        "outline-offset": 5,
        "outline-opacity": 0.92,
        "outline-width": 1,
        "overlay-opacity": 0,
      },
    },
    { selector: "node.label-collision-hidden", style: { label: "" } },
  ];
}

export function HostGraph({ hosts, missionId, selectedId, onError, onSelect }: HostGraphProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const graphRef = useRef<Core | null>(null);
  const selectRef = useRef(onSelect);
  const selectedRef = useRef(selectedId);
  const placementsRef = useRef(new Map<string, HostPlacement>());
  const groupOrderRef = useRef(new Map<string, number>());
  const missionRef = useRef<string | null>(null);
  const hasFitRef = useRef(false);
  const auditFrameRef = useRef<number | null>(null);
  const [zoomPercent, setZoomPercent] = useState(100);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [collisionCount, setCollisionCount] = useState(0);
  const [labelTier, setLabelTier] = useState<TopologyLabelTier>("rich");
  selectRef.current = onSelect;
  selectedRef.current = selectedId;

  const syncViewport = useCallback(() => {
    const graph = graphRef.current;
    const container = containerRef.current;
    if (!graph || !container) return;
    const nextPan = graph.pan();
    const zoom = graph.zoom();
    setZoomPercent(topologyZoomPercent(zoom));
    setPan({ x: Math.round(nextPan.x), y: Math.round(nextPan.y) });
    container.style.setProperty("--topology-grid-x", `${nextPan.x}px`);
    container.style.setProperty("--topology-grid-y", `${nextPan.y}px`);
    container.style.setProperty("--topology-grid-size", `${Math.max(18, 42 * zoom)}px`);
  }, []);

  const auditLabels = useCallback(() => {
    const graph = graphRef.current;
    const container = containerRef.current;
    if (!graph || !container) return;
    if (auditFrameRef.current !== null) cancelAnimationFrame(auditFrameRef.current);
    auditFrameRef.current = requestAnimationFrame(() => {
      const hostNodes = graph.nodes("node[kind = 'host']");
      hostNodes.removeClass("label-collision-hidden");
      const geometry: TopologyLabelGeometry[] = [];
      hostNodes.forEach((node) => {
        const label = node.data("displayLabel")
          ? node.renderedBoundingBox({
              includeEdges: false,
              includeLabels: true,
              includeNodes: false,
              includeOverlays: false,
              includeUnderlays: false,
            })
          : null;
        geometry.push({
          id: node.id(),
          body: node.renderedBoundingBox({
            includeEdges: false,
            includeLabels: false,
            includeNodes: true,
            includeOverlays: false,
            includeUnderlays: false,
          }),
          label,
        });
      });
      const collisions = collidingTopologyLabels(
        geometry,
        { height: container.clientHeight, width: container.clientWidth },
        4,
      );
      for (const id of collisions) graph.getElementById(id).addClass("label-collision-hidden");
      setCollisionCount(collisions.size);
      auditFrameRef.current = null;
    });
  }, []);

  const applySemanticLabels = useCallback(() => {
    const graph = graphRef.current;
    if (!graph) return;
    const tier = topologyLabelTier(graph.zoom());
    setLabelTier(tier);
    graph.nodes("node[kind = 'host']").forEach((node) => {
      node.data("displayLabel", topologyLabel(node.data("hostname"), node.data("os"), tier));
    });
    auditLabels();
  }, [auditLabels]);

  useEffect(() => {
    if (!containerRef.current) return;
    try {
      const graph = cytoscape({
        autoungrabify: true,
        boxSelectionEnabled: false,
        container: containerRef.current,
        elements: [],
        layout: { name: "preset", fit: false },
        maxZoom: MAX_TOPOLOGY_ZOOM,
        minZoom: MIN_TOPOLOGY_ZOOM,
        panningEnabled: true,
        selectionType: "single",
        style: topologyStyle(),
        userPanningEnabled: true,
        userZoomingEnabled: true,
        wheelSensitivity: 0.22,
        zoomingEnabled: true,
      });
      graphRef.current = graph;
      graph.on("tap", "node[kind = 'host']", (event) => selectRef.current(event.target.id()));
      graph.on("pan zoom", () => {
        syncViewport();
        applySemanticLabels();
      });
      syncViewport();
    } catch {
      onError();
    }
    return () => {
      if (auditFrameRef.current !== null) cancelAnimationFrame(auditFrameRef.current);
      graphRef.current?.destroy();
      graphRef.current = null;
    };
  }, [applySemanticLabels, onError, syncViewport]);

  useEffect(() => {
    const graph = graphRef.current;
    if (!graph) return;
    const missionChanged = missionRef.current !== missionId;
    const shouldFit = needsInitialTopologyFit(
      missionRef.current,
      missionId,
      hasFitRef.current,
      hosts.length,
    );
    if (missionChanged) {
      placementsRef.current.clear();
      groupOrderRef.current.clear();
      hasFitRef.current = false;
      missionRef.current = missionId;
    }
    const previousViewport = { pan: graph.pan(), zoom: graph.zoom() };
    graph.elements().remove();
    graph.add(topologyElements(hosts, placementsRef.current, groupOrderRef.current));
    graph.layout({ name: "preset", fit: false }).run();
    if (shouldFit && hosts.length > 0) {
      graph.fit(graph.elements(), 72);
      hasFitRef.current = true;
    } else if (!missionChanged) graph.viewport(previousViewport);
    applySemanticLabels();
    syncViewport();
  }, [applySemanticLabels, hosts, missionId, syncViewport]);

  useEffect(() => {
    const graph = graphRef.current;
    if (!graph) return;
    graph.$(":selected").unselect();
    if (selectedId) graph.getElementById(selectedId).select();
    auditLabels();
  }, [auditLabels, selectedId]);

  const zoomBy = useCallback(
    (direction: 1 | -1) => {
      const graph = graphRef.current;
      const container = containerRef.current;
      if (!graph || !container) return;
      const level = steppedTopologyZoom(graph.zoom(), direction);
      const selected = selectedRef.current
        ? graph.getElementById(selectedRef.current)
        : graph.collection();
      if (selected.nonempty()) graph.zoom({ level, position: selected.position() });
      else
        graph.zoom({
          level,
          renderedPosition: { x: container.clientWidth / 2, y: container.clientHeight / 2 },
        });
      syncViewport();
      applySemanticLabels();
    },
    [applySemanticLabels, syncViewport],
  );

  const fitAll = useCallback(() => {
    const graph = graphRef.current;
    if (!graph || graph.elements().empty()) return;
    graph.fit(graph.elements(), 72);
    syncViewport();
    applySemanticLabels();
  }, [applySemanticLabels, syncViewport]);

  const centerSelected = useCallback(() => {
    const graph = graphRef.current;
    if (!graph || !selectedRef.current) return;
    const node = graph.getElementById(selectedRef.current) as NodeSingular;
    if (node.empty()) return;
    graph.center(node);
    syncViewport();
    auditLabels();
  }, [auditLabels, syncViewport]);

  const selectedHost = hosts.find((host) => host.endpoint_id === selectedId);

  return (
    <section
      aria-label="Host map"
      className="graph-panel"
      onKeyDown={(event) => {
        const shortcut = topologyShortcutFor(event.key, event.target as HTMLElement);
        if (!shortcut) return;
        event.preventDefault();
        if (shortcut === "zoom-in") zoomBy(1);
        if (shortcut === "zoom-out") zoomBy(-1);
        if (shortcut === "fit") fitAll();
        if (shortcut === "center-selected") centerSelected();
      }}
    >
      <div className="topology-band">
        <div>
          <span className="section-kicker">Reported topology</span>
          <h2>Host topology</h2>
        </div>
        <div className="selected-host-summary" aria-live="polite">
          <span>Selected</span>
          <strong>{selectedHost ? hostLabel(selectedHost) : "None"}</strong>
        </div>
        <fieldset className="viewport-control-group">
          <legend className="sr-only">Topology viewport controls</legend>
          <div className="viewport-controls">
            <button
              aria-label="Zoom out"
              disabled={zoomPercent <= MIN_TOPOLOGY_ZOOM * 100}
              onClick={() => zoomBy(-1)}
              type="button"
            >
              −
            </button>
            <output aria-label="Topology zoom">{zoomPercent}%</output>
            <button
              aria-label="Zoom in"
              disabled={zoomPercent >= MAX_TOPOLOGY_ZOOM * 100}
              onClick={() => zoomBy(1)}
              type="button"
            >
              +
            </button>
            <button onClick={fitAll} type="button">
              Fit all
            </button>
            <button disabled={!selectedHost} onClick={centerSelected} type="button">
              Center selected
            </button>
          </div>
        </fieldset>
      </div>
      <fieldset className="map-node-proxies">
        <legend className="sr-only">Host map nodes</legend>
        {hosts.map((host) => (
          <button
            aria-label={`${hostLabel(host)}, ${statusFor(host)}, ${membershipLabel(host.membership)}`}
            aria-pressed={selectedId === host.endpoint_id}
            className={selectedId === host.endpoint_id ? "selected" : ""}
            data-testid={`host-map-node-${host.endpoint_id}`}
            key={host.endpoint_id}
            onClick={() => onSelect(host.endpoint_id)}
            type="button"
          >
            <span className={`status-dot status-${statusFor(host)}`} />
            {hostLabel(host)}
          </button>
        ))}
      </fieldset>
      <div
        aria-label="Interactive infinite host topology. Drag the background to pan, use wheel or pinch to zoom, or use the viewport controls."
        className="graph-canvas"
        data-collision-count={collisionCount}
        data-label-tier={labelTier}
        data-pan-x={pan.x}
        data-pan-y={pan.y}
        data-zoom={zoomPercent}
        ref={containerRef}
        role="application"
        tabIndex={0}
      />
      <div className="topology-footnote">
        <span>Boundaries show reported membership only</span>
        <span>Drag to pan · wheel/pinch to zoom</span>
      </div>
    </section>
  );
}
