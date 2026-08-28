import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { host } from "../test/fixtures";

const graph = vi.hoisted(() => ({
  add: vi.fn(),
  destroy: vi.fn(),
  elements: vi.fn(() => ({ remove: vi.fn() })),
  getElementById: vi.fn(() => ({ select: vi.fn() })),
  layout: vi.fn(() => ({ run: vi.fn() })),
  on: vi.fn(),
  pan: vi.fn(() => ({ x: 2, y: 3 })),
  zoom: vi.fn(() => 1),
  $: vi.fn(() => ({ unselect: vi.fn() })),
}));
const cytoscape = vi.hoisted(() => vi.fn(() => graph));
vi.mock("cytoscape", () => ({ default: cytoscape }));

import { HostGraph } from "./HostGraph";

describe("HostGraph", () => {
  beforeEach(() => vi.clearAllMocks());

  it("provides keyboard/click host nodes and preserves graph controls", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    const { rerender } = render(
      <HostGraph hosts={[host]} selectedId={null} onError={vi.fn()} onSelect={onSelect} />,
    );
    expect(screen.getByRole("region", { name: "Host map" })).toBeInTheDocument();
    const proxy = screen.getByTestId(`host-map-node-${host.endpoint_id}`);
    await user.click(proxy);
    expect(onSelect).toHaveBeenCalledWith(host.endpoint_id);
    rerender(
      <HostGraph
        hosts={[{ ...host, collection_status: "partial" }]}
        selectedId={host.endpoint_id}
        onError={vi.fn()}
        onSelect={onSelect}
      />,
    );
    expect(proxy).toHaveAttribute("aria-pressed", "true");
    expect(graph.pan).toHaveBeenCalled();
    expect(graph.zoom).toHaveBeenCalled();
  });

  it("reports graph initialization failure without losing the semantic UI", () => {
    cytoscape.mockImplementationOnce(() => {
      throw new Error("canvas failed");
    });
    const onError = vi.fn();
    render(<HostGraph hosts={[host]} selectedId={null} onError={onError} onSelect={vi.fn()} />);
    expect(onError).toHaveBeenCalled();
    expect(screen.getByTestId(`host-map-node-${host.endpoint_id}`)).toBeInTheDocument();
  });
});
