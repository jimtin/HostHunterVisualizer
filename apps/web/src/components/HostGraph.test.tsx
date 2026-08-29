import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { host } from "../test/fixtures";

const mocks = vi.hoisted(() => {
  const data = new Map<string, unknown>([
    ["hostname", "FIN-WS01"],
    ["os", "Windows"],
    ["displayLabel", "FIN-WS01\nWindows"],
  ]);
  const hostNode = {
    addClass: vi.fn(),
    data: vi.fn((key: string, value?: unknown) => {
      if (value !== undefined) data.set(key, value);
      return data.get(key);
    }),
    empty: vi.fn(() => false),
    id: vi.fn(() => "hh_abcdefghijklmnopqrstuvwxyz234567abcdefghijklmnopqrst"),
    position: vi.fn(() => ({ x: 20, y: 30 })),
    renderedBoundingBox: vi.fn((options: { includeLabels?: boolean }) =>
      options.includeLabels
        ? { x1: 10, x2: 40, y1: 50, y2: 62 }
        : { x1: 12, x2: 38, y1: 12, y2: 38 },
    ),
    select: vi.fn(),
  };
  const hostNodes = {
    forEach: vi.fn((callback: (node: typeof hostNode) => void) => callback(hostNode)),
    removeClass: vi.fn(),
  };
  const elements = {
    empty: vi.fn(() => false),
    remove: vi.fn(),
  };
  const emptyCollection = {
    nonempty: vi.fn(() => false),
    position: vi.fn(() => ({ x: 0, y: 0 })),
  };
  const eventHandlers = new Map<string, (...args: unknown[]) => void>();
  const graph = {
    $: vi.fn(() => ({ unselect: vi.fn() })),
    add: vi.fn(),
    center: vi.fn(),
    collection: vi.fn(() => emptyCollection),
    destroy: vi.fn(),
    elements: vi.fn(() => elements),
    fit: vi.fn(),
    getElementById: vi.fn(() => hostNode),
    layout: vi.fn(() => ({ run: vi.fn() })),
    nodes: vi.fn(() => hostNodes),
    on: vi.fn((events: string, selectorOrCallback: unknown, callback?: unknown) => {
      eventHandlers.set(events, (callback ?? selectorOrCallback) as (...args: unknown[]) => void);
    }),
    pan: vi.fn(() => ({ x: 2, y: 3 })),
    viewport: vi.fn(),
    zoom: vi.fn((value?: unknown) => (value === undefined ? 1 : undefined)),
  };
  return { elements, eventHandlers, graph, hostNode, hostNodes };
});

const cytoscape = vi.hoisted(() => vi.fn((_options?: unknown) => mocks.graph));
vi.mock("cytoscape", () => ({ default: cytoscape }));

import { HostGraph, topologyElements } from "./HostGraph";

describe("HostGraph", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.eventHandlers.clear();
  });

  it("creates stable circular grouped topology elements", () => {
    const placements = new Map();
    const groups = new Map();
    const second = { ...host, endpoint_id: "endpoint-2", membership: { type: "unknown" as const } };
    const elements = topologyElements([host, second], placements, groups);
    expect(elements).toHaveLength(4);
    expect(elements.find((element) => element.data.id === host.endpoint_id)?.data.parent).toBe(
      "group:domain:example.test",
    );
    expect(elements.find((element) => element.data.id === "endpoint-2")?.data.parent).toBe(
      "group:unknown:unknown",
    );
    expect(placements.size).toBe(2);
    expect(groups.size).toBe(2);
  });

  it("provides selection, viewport controls, shortcuts and actual Canvas tap behavior", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(
      <HostGraph
        hosts={[host]}
        missionId="run-1"
        selectedId={null}
        onError={vi.fn()}
        onSelect={onSelect}
      />,
    );
    expect(screen.getByRole("region", { name: "Host map" })).toBeInTheDocument();
    await user.click(screen.getByTestId(`host-map-node-${host.endpoint_id}`));
    expect(onSelect).toHaveBeenCalledWith(host.endpoint_id);

    const tap = mocks.eventHandlers.get("tap");
    tap?.({ target: { id: () => host.endpoint_id } });
    expect(onSelect).toHaveBeenLastCalledWith(host.endpoint_id);

    await user.click(screen.getByRole("button", { name: "Zoom in" }));
    expect(mocks.graph.zoom).toHaveBeenCalledWith(
      expect.objectContaining({ level: 1.1, renderedPosition: expect.any(Object) }),
    );
    await user.click(screen.getByRole("button", { name: "Fit all" }));
    expect(mocks.graph.fit).toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Center selected" })).toBeDisabled();

    const canvas = screen.getByRole("application", {
      name: /Interactive infinite host topology/,
    });
    canvas.focus();
    await user.keyboard("+");
    expect(mocks.graph.zoom).toHaveBeenCalled();

    const options = cytoscape.mock.calls[0]?.[0] as
      | { style?: Array<{ selector?: string; style?: Record<string, unknown> }> }
      | undefined;
    const hostStyle = options?.style?.find(
      (entry: { selector?: string }) => entry.selector === "node[kind = 'host']",
    );
    expect(hostStyle?.style).toMatchObject({ height: 72, shape: "ellipse", width: 72 });
  });

  it("fits the first mission population and preserves later viewport state", () => {
    const { rerender } = render(
      <HostGraph
        hosts={[host]}
        missionId="run-1"
        selectedId={host.endpoint_id}
        onError={vi.fn()}
        onSelect={vi.fn()}
      />,
    );
    expect(mocks.graph.fit).toHaveBeenCalled();
    expect(mocks.hostNode.select).toHaveBeenCalled();
    rerender(
      <HostGraph
        hosts={[{ ...host, collection_status: "partial" }]}
        missionId="run-1"
        selectedId={host.endpoint_id}
        onError={vi.fn()}
        onSelect={vi.fn()}
      />,
    );
    expect(mocks.graph.viewport).toHaveBeenCalledWith({ pan: { x: 2, y: 3 }, zoom: 1 });
  });

  it("centers and zooms around selection and supports every scoped keyboard command", async () => {
    const user = userEvent.setup();
    const selectedCollection = {
      ...mocks.hostNode,
      nonempty: vi.fn(() => true),
    };
    mocks.graph.getElementById.mockReturnValue(selectedCollection);
    render(
      <HostGraph
        hosts={[host]}
        missionId="run-selected"
        selectedId={host.endpoint_id}
        onError={vi.fn()}
        onSelect={vi.fn()}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Zoom in" }));
    expect(mocks.graph.zoom).toHaveBeenCalledWith(
      expect.objectContaining({ level: 1.1, position: { x: 20, y: 30 } }),
    );
    await user.click(screen.getByRole("button", { name: "Center selected" }));
    expect(mocks.graph.center).toHaveBeenCalledWith(selectedCollection);

    const canvas = screen.getByRole("application", {
      name: /Interactive infinite host topology/,
    });
    canvas.focus();
    await user.keyboard("-0C");
    expect(mocks.graph.fit).toHaveBeenCalled();
    expect(mocks.graph.center).toHaveBeenCalled();
    act(() => mocks.eventHandlers.get("pan zoom")?.());
    expect(canvas).toHaveAttribute("data-pan-x", "2");
  });

  it("reports graph initialization failure without losing semantic proxies", () => {
    cytoscape.mockImplementationOnce(() => {
      throw new Error("canvas failed");
    });
    const onError = vi.fn();
    render(
      <HostGraph
        hosts={[host]}
        missionId="run-1"
        selectedId={null}
        onError={onError}
        onSelect={vi.fn()}
      />,
    );
    expect(onError).toHaveBeenCalled();
    expect(screen.getByTestId(`host-map-node-${host.endpoint_id}`)).toBeInTheDocument();
  });
});
