import { describe, expect, it } from "vitest";
import {
  clampTopologyZoom,
  MAX_TOPOLOGY_ZOOM,
  MIN_TOPOLOGY_ZOOM,
  needsInitialTopologyFit,
  steppedTopologyZoom,
  topologyShortcutFor,
  topologyZoomPercent,
} from "./topologyViewport";

describe("topology viewport policy", () => {
  it("clamps finite and invalid zoom values", () => {
    expect(clampTopologyZoom(0)).toBe(MIN_TOPOLOGY_ZOOM);
    expect(clampTopologyZoom(9)).toBe(MAX_TOPOLOGY_ZOOM);
    expect(clampTopologyZoom(1.25)).toBe(1.25);
    expect(clampTopologyZoom(Number.NaN)).toBe(1);
  });

  it("steps predictably without overshooting bounds", () => {
    expect(steppedTopologyZoom(1, 1)).toBe(1.1);
    expect(steppedTopologyZoom(1, -1)).toBe(0.9);
    expect(steppedTopologyZoom(MAX_TOPOLOGY_ZOOM, 1)).toBe(MAX_TOPOLOGY_ZOOM);
    expect(steppedTopologyZoom(MIN_TOPOLOGY_ZOOM, -1)).toBe(MIN_TOPOLOGY_ZOOM);
    expect(topologyZoomPercent(1.256)).toBe(126);
  });

  it("maps scoped shortcuts and ignores form editing", () => {
    const div = { isContentEditable: false, tagName: "DIV" };
    expect(topologyShortcutFor("+", div)).toBe("zoom-in");
    expect(topologyShortcutFor("=", div)).toBe("zoom-in");
    expect(topologyShortcutFor("-", div)).toBe("zoom-out");
    expect(topologyShortcutFor("0", div)).toBe("fit");
    expect(topologyShortcutFor("C", div)).toBe("center-selected");
    expect(topologyShortcutFor("x", div)).toBeNull();
    expect(topologyShortcutFor("+", { isContentEditable: false, tagName: "INPUT" })).toBeNull();
    expect(topologyShortcutFor("+", { isContentEditable: true, tagName: "DIV" })).toBeNull();
    expect(topologyShortcutFor("+", null)).toBe("zoom-in");
  });

  it("fits only the first non-empty population of a mission", () => {
    expect(needsInitialTopologyFit(null, "run-1", false, 0)).toBe(false);
    expect(needsInitialTopologyFit(null, "run-1", false, 1)).toBe(true);
    expect(needsInitialTopologyFit("run-1", "run-1", false, 1)).toBe(true);
    expect(needsInitialTopologyFit("run-1", "run-1", true, 25)).toBe(false);
    expect(needsInitialTopologyFit("run-1", "run-2", true, 1)).toBe(true);
  });
});
