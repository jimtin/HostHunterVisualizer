import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getProcesses: vi.fn(),
  graphOn: vi.fn(),
  chartOn: vi.fn(),
  graphCreate: vi.fn(),
  graphHandlers: new Map<string, (...args: unknown[]) => void>(),
  chartHandlers: new Map<string, (...args: unknown[]) => void>(),
  toggleClass: vi.fn(),
  graphResize: vi.fn(),
  graphDestroy: vi.fn(),
  chartResize: vi.fn(),
  chartDispose: vi.fn(),
  graphFailure: false,
}));

vi.mock("../api", () => ({ api: { getProcesses: mocks.getProcesses } }));
vi.mock("cytoscape", () => ({
  default: vi.fn((options: unknown) => {
    if (mocks.graphFailure) throw new Error("synthetic graph failure");
    mocks.graphCreate(options);
    return {
      on: mocks.graphOn.mockImplementation(
        (
          name: string,
          selectorOrHandler: string | ((...args: unknown[]) => void),
          handler?: (...args: unknown[]) => void,
        ) => {
          mocks.graphHandlers.set(
            name,
            handler ?? (selectorOrHandler as (...args: unknown[]) => void),
          );
        },
      ),
      nodes: vi.fn(() => ({ toggleClass: mocks.toggleClass })),
      zoom: vi.fn(() => 1),
      getElementById: vi.fn(() => ({ select: vi.fn() })),
      resize: mocks.graphResize,
      destroy: mocks.graphDestroy,
    };
  }),
}));
vi.mock("echarts", () => ({
  init: vi.fn(() => ({
    setOption: vi.fn(),
    on: mocks.chartOn.mockImplementation((name: string, handler: (...args: unknown[]) => void) =>
      mocks.chartHandlers.set(name, handler),
    ),
    resize: mocks.chartResize,
    dispose: mocks.chartDispose,
  })),
}));

import { ProcessActivity, toIsoFilter } from "./ProcessActivity";

const process = {
  event_id: "11111111-1111-4111-8111-111111111111",
  process_instance_id: "11111111-1111-4111-8111-111111111111",
  pid: 700,
  name: "rundll32.exe",
  executable: "C:\\Windows\\System32\\rundll32.exe",
  command_line: "rundll32.exe example.dll,EntryPoint",
  token_elevation: "limited",
  integrity_level: "medium",
  parent_pid: 3700,
  correlation_quality: "unresolved" as const,
  occurred_at: "2026-08-29T04:12:31.427Z",
  processing_state: "completed" as const,
  evidence: { event: { action: "process-started" }, process: { pid: 700 } },
};

const response = {
  endpoint_id: "hh_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  items: [process],
  limit: 200,
  has_more: false,
  processing: { pending: 0, retrying: 0, failed: 0, failures: [] },
};

describe("ProcessActivity", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.graphHandlers.clear();
    mocks.chartHandlers.clear();
    mocks.graphFailure = false;
    mocks.getProcesses.mockResolvedValue(response);
  });

  it("normalizes valid date filters and omits empty or invalid values", () => {
    expect(toIsoFilter("")).toBeUndefined();
    expect(toIsoFilter("not-a-date")).toBeUndefined();
    expect(toIsoFilter("2026-08-29T04:12")).toBe("2026-08-29T04:12:00.000Z");
  });

  it("renders bounded ancestry, timeline, semantic selection, filtering, and evidence", async () => {
    const user = userEvent.setup();
    mocks.getProcesses.mockResolvedValue({ ...response, has_more: true });
    render(<ProcessActivity endpointId={response.endpoint_id} />);

    expect(screen.getByRole("status")).toHaveTextContent("Loading process activity");
    expect(await screen.findByRole("heading", { name: "Process ancestry" })).toBeInTheDocument();
    expect(
      screen.getByRole("application", { name: "Interactive process ancestry canvas" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Process start timeline" })).toBeInTheDocument();
    expect(screen.getByText("rundll32.exe example.dll,EntryPoint")).toBeInTheDocument();
    expect(screen.getByText(/"action": "process-started"/)).toBeInTheDocument();
    expect(screen.getByText(/Showing the newest 1 matching process starts/)).toBeInTheDocument();
    await waitFor(() => expect(mocks.graphCreate).toHaveBeenCalled());
    const graphOptions = mocks.graphCreate.mock.calls[0]?.[0] as {
      minZoom: number;
      maxZoom: number;
      layout: { nodeDimensionsIncludeLabels: boolean };
      style: Array<{ selector: string; style: Record<string, unknown> }>;
    };
    expect(graphOptions).toMatchObject({ minZoom: 0.2, maxZoom: 4 });
    expect(graphOptions.layout.nodeDimensionsIncludeLabels).toBe(true);
    expect(graphOptions.style.find((rule) => rule.selector === "node")?.style).toMatchObject({
      shape: "ellipse",
      width: 54,
      height: 54,
      "text-valign": "bottom",
      "text-background-opacity": 0.92,
    });

    await user.type(screen.getByLabelText("Search processes"), "rundll32");
    await waitFor(() =>
      expect(mocks.getProcesses).toHaveBeenLastCalledWith(response.endpoint_id, {
        search: "rundll32",
      }),
    );
    const callsBeforeRefresh = mocks.getProcesses.mock.calls.length;
    await user.click(screen.getByRole("button", { name: "Refresh" }));
    await waitFor(() => expect(mocks.getProcesses).toHaveBeenCalledTimes(callsBeforeRefresh + 1));
  });

  it("shows pending, retry, and preserved terminal-failure evidence", async () => {
    mocks.getProcesses.mockResolvedValue({
      ...response,
      processing: {
        pending: 2,
        retrying: 1,
        failed: 1,
        failures: [
          {
            event_id: "22222222-2222-4222-8222-222222222222",
            error_code: "projection_failed",
            evidence: { event: { id: "preserved" } },
          },
        ],
      },
    });
    const user = userEvent.setup();
    render(<ProcessActivity endpointId={response.endpoint_id} />);

    expect(
      await screen.findByText(/2 events awaiting projection; 1 scheduled for retry/),
    ).toBeInTheDocument();
    await user.click(screen.getByText(/1 process event could not be projected/));
    const failure = screen.getByText("projection_failed").closest("article");
    expect(failure).not.toBeNull();
    expect(screen.getByText(/"id": "preserved"/)).toBeInTheDocument();
  });

  it("automatically refreshes accepted events until projection completes", async () => {
    mocks.getProcesses
      .mockResolvedValueOnce({
        ...response,
        items: [],
        processing: { pending: 1, retrying: 0, failed: 0, failures: [] },
      })
      .mockResolvedValueOnce(response);
    render(<ProcessActivity endpointId={response.endpoint_id} />);

    expect(await screen.findByText(/1 event awaiting projection/)).toBeInTheDocument();
    await waitFor(() => expect(mocks.getProcesses).toHaveBeenCalledTimes(2), { timeout: 2_000 });
    expect(await screen.findByRole("button", { name: /rundll32.exe/ })).toBeInTheDocument();
    expect(screen.queryByText(/awaiting projection/)).not.toBeInTheDocument();
  });

  it("covers empty, unavailable, and retry states", async () => {
    const user = userEvent.setup();
    mocks.getProcesses.mockResolvedValueOnce({ ...response, items: [] });
    const { rerender } = render(<ProcessActivity endpointId={response.endpoint_id} />);
    expect(
      await screen.findByText("No process starts match this host and time window."),
    ).toBeInTheDocument();

    mocks.getProcesses.mockRejectedValueOnce(new Error("Projection database offline"));
    rerender(<ProcessActivity endpointId={`hh_${"b".repeat(52)}`} />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Projection database offline");
    mocks.getProcesses.mockResolvedValueOnce(response);
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("heading", { name: "Process ancestry" })).toBeInTheDocument();
  });

  it("keeps the semantic evidence path when a visual renderer fails", async () => {
    mocks.graphFailure = true;
    render(<ProcessActivity endpointId={response.endpoint_id} />);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "complete semantic process list and canonical evidence remain available",
    );
    expect(screen.getByRole("button", { name: /rundll32.exe/ })).toBeInTheDocument();
  });

  it("links parents, accepts graph and timeline selection, filters by time, and disposes renderers", async () => {
    const child = {
      ...process,
      event_id: "33333333-3333-4333-8333-333333333333",
      process_instance_id: "33333333-3333-4333-8333-333333333333",
      pid: 701,
      name: "child.exe",
      command_line: null,
      parent_event_id: process.event_id,
      correlation_quality: "derived" as const,
    };
    mocks.getProcesses.mockResolvedValue({ ...response, items: [process, child] });
    const { unmount } = render(<ProcessActivity endpointId={response.endpoint_id} />);
    await screen.findByRole("heading", { name: "Process ancestry" });
    await waitFor(() => expect(mocks.graphHandlers.get("tap")).toBeTypeOf("function"));

    const graphOptions = mocks.graphCreate.mock.calls[0]?.[0] as {
      elements: Array<{ data: { id: string; source?: string; target?: string } }>;
    };
    expect(graphOptions.elements).toContainEqual({
      data: { id: `edge:${child.event_id}`, source: process.event_id, target: child.event_id },
    });
    mocks.graphHandlers.get("tap")?.({ target: { id: () => child.event_id } });
    expect(await screen.findByText("Not present in source event")).toBeInTheDocument();
    mocks.graphHandlers.get("zoom")?.();
    expect(mocks.toggleClass).toHaveBeenCalledWith("labels-hidden", false);

    mocks.chartHandlers.get("click")?.({ value: [child.occurred_at, 1, child.event_id] });
    mocks.chartHandlers.get("click")?.({ value: [child.occurred_at, 1, 701] });
    window.dispatchEvent(new Event("resize"));
    expect(mocks.graphResize).toHaveBeenCalled();
    expect(mocks.chartResize).toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText("Process start from"), {
      target: { value: "2026-08-29T04:00" },
    });
    fireEvent.change(screen.getByLabelText("Process start to"), {
      target: { value: "2026-08-29T05:00" },
    });
    await waitFor(() =>
      expect(mocks.getProcesses).toHaveBeenLastCalledWith(response.endpoint_id, {
        from: "2026-08-29T04:00:00.000Z",
        to: "2026-08-29T05:00:00.000Z",
      }),
    );
    unmount();
    expect(mocks.graphDestroy).toHaveBeenCalled();
    expect(mocks.chartDispose).toHaveBeenCalled();
  });

  it("uses a safe generic message for non-Error API failures", async () => {
    mocks.getProcesses.mockRejectedValueOnce({ offline: true });
    render(<ProcessActivity endpointId={response.endpoint_id} />);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Process activity could not be loaded",
    );
  });
});
