export const MIN_TOPOLOGY_ZOOM = 0.2;
export const MAX_TOPOLOGY_ZOOM = 4;
export const TOPOLOGY_ZOOM_STEP = 0.1;

export type TopologyShortcut = "zoom-in" | "zoom-out" | "fit" | "center-selected";

export function clampTopologyZoom(value: number): number {
  if (!Number.isFinite(value)) return 1;
  return Math.min(MAX_TOPOLOGY_ZOOM, Math.max(MIN_TOPOLOGY_ZOOM, value));
}

export function steppedTopologyZoom(current: number, direction: 1 | -1): number {
  const stepped = Math.round((current + direction * TOPOLOGY_ZOOM_STEP) * 10) / 10;
  return clampTopologyZoom(stepped);
}

export function topologyZoomPercent(value: number): number {
  return Math.round(clampTopologyZoom(value) * 100);
}

export function topologyShortcutFor(
  key: string,
  target: Pick<HTMLElement, "isContentEditable" | "tagName"> | null,
): TopologyShortcut | null {
  if (
    target?.isContentEditable ||
    target?.tagName === "INPUT" ||
    target?.tagName === "TEXTAREA" ||
    target?.tagName === "SELECT"
  )
    return null;
  if (key === "+" || key === "=") return "zoom-in";
  if (key === "-") return "zoom-out";
  if (key === "0") return "fit";
  if (key.toLocaleLowerCase() === "c") return "center-selected";
  return null;
}

export function needsInitialTopologyFit(
  previousMissionId: string | null,
  missionId: string,
  hasFitCurrentMission: boolean,
  hostCount: number,
): boolean {
  if (hostCount === 0) return false;
  return previousMissionId !== missionId || !hasFitCurrentMission;
}
