export type TopologyLabelTier = "hidden" | "hostname" | "rich";

export interface TopologyRect {
  x1: number;
  x2: number;
  y1: number;
  y2: number;
}

export interface TopologyLabelGeometry {
  id: string;
  body: TopologyRect;
  label: TopologyRect | null;
}

export function topologyLabelTier(zoom: number): TopologyLabelTier {
  if (zoom < 0.35) return "hidden";
  if (zoom < 0.65) return "hostname";
  return "rich";
}

export function topologyLabel(hostname: string, os: string, tier: TopologyLabelTier): string {
  if (tier === "hidden") return "";
  if (tier === "hostname") return hostname;
  return `${hostname}\n${os}`;
}

export function topologyRectsOverlap(a: TopologyRect, b: TopologyRect, gap = 0): boolean {
  return !(a.x2 + gap <= b.x1 || b.x2 + gap <= a.x1 || a.y2 + gap <= b.y1 || b.y2 + gap <= a.y1);
}

export function collidingTopologyLabels(
  geometry: TopologyLabelGeometry[],
  viewport: { width: number; height: number },
  gap = 4,
): Set<string> {
  const colliding = new Set<string>();
  for (const item of geometry) {
    if (!item.label) continue;
    const label = item.label;
    if (
      label.x1 < gap ||
      label.y1 < gap ||
      label.x2 > viewport.width - gap ||
      label.y2 > viewport.height - gap
    )
      colliding.add(item.id);
    for (const other of geometry) {
      if (other.id === item.id) continue;
      if (topologyRectsOverlap(label, other.body, gap)) colliding.add(item.id);
      if (other.label && topologyRectsOverlap(label, other.label, gap)) {
        colliding.add(item.id);
        colliding.add(other.id);
      }
    }
  }
  return colliding;
}
