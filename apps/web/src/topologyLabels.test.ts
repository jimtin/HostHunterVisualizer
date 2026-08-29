import { describe, expect, it } from "vitest";
import {
  collidingTopologyLabels,
  topologyLabel,
  topologyLabelTier,
  topologyRectsOverlap,
} from "./topologyLabels";

const rect = (x1: number, y1: number, x2: number, y2: number) => ({ x1, x2, y1, y2 });

describe("topology label policy", () => {
  it("uses deterministic semantic zoom tiers", () => {
    expect(topologyLabelTier(0.2)).toBe("hidden");
    expect(topologyLabelTier(0.349)).toBe("hidden");
    expect(topologyLabelTier(0.35)).toBe("hostname");
    expect(topologyLabelTier(0.649)).toBe("hostname");
    expect(topologyLabelTier(0.65)).toBe("rich");
    expect(topologyLabel("ЛАБ-01", "Windows 11", "hidden")).toBe("");
    expect(topologyLabel("LAB-01", "Windows 11", "hostname")).toBe("LAB-01");
    expect(topologyLabel("LAB-01", "Windows 11", "rich")).toBe("LAB-01\nWindows 11");
  });

  it("treats touching protected boxes as non-overlapping until a gap is required", () => {
    expect(topologyRectsOverlap(rect(0, 0, 10, 10), rect(10, 0, 20, 10))).toBe(false);
    expect(topologyRectsOverlap(rect(0, 0, 10, 10), rect(9, 0, 20, 10))).toBe(true);
    expect(topologyRectsOverlap(rect(0, 0, 10, 10), rect(14, 0, 20, 10), 5)).toBe(true);
  });

  it("flags labels outside the viewport or intersecting bodies and labels", () => {
    const collisions = collidingTopologyLabels(
      [
        { id: "outside", body: rect(20, 20, 40, 40), label: rect(-1, 50, 30, 60) },
        { id: "body-hit", body: rect(50, 20, 70, 40), label: rect(135, 20, 155, 30) },
        { id: "label-a", body: rect(110, 20, 130, 40), label: rect(80, 50, 110, 60) },
        { id: "label-b", body: rect(150, 20, 170, 40), label: rect(105, 50, 135, 60) },
      ],
      { width: 200, height: 100 },
      4,
    );
    expect([...collisions].sort()).toEqual(["body-hit", "label-a", "label-b", "outside"]);
  });

  it("does not hide a label merely because it touches its own node anchor", () => {
    expect(
      collidingTopologyLabels(
        [{ id: "self", body: rect(20, 20, 40, 40), label: rect(15, 36, 45, 50) }],
        { width: 100, height: 100 },
        4,
      ).size,
    ).toBe(0);
  });

  it("accepts disjoint protected labels", () => {
    expect(
      collidingTopologyLabels(
        [
          { id: "a", body: rect(20, 20, 40, 40), label: rect(15, 50, 45, 60) },
          { id: "b", body: rect(100, 20, 120, 40), label: rect(95, 50, 125, 60) },
        ],
        { width: 160, height: 100 },
        4,
      ).size,
    ).toBe(0);
  });
});
