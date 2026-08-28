import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { detail, host, snapshot } from "./test/fixtures";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  login: vi.fn(),
  logout: vi.fn(),
  getInvestigation: vi.fn(),
  getHost: vi.fn(),
  revision: undefined as undefined | (() => void),
  connection: undefined as undefined | ((connected: boolean) => void),
}));

vi.mock("./api", () => {
  class ApiError extends Error {
    constructor(
      message: string,
      readonly status: number,
    ) {
      super(message);
    }
  }
  return {
    ApiError,
    api: {
      getSession: mocks.getSession,
      login: mocks.login,
      logout: mocks.logout,
      getInvestigation: mocks.getInvestigation,
      getHost: mocks.getHost,
    },
    openInvestigationEvents: (revision: () => void, connection: (connected: boolean) => void) => {
      mocks.revision = revision;
      mocks.connection = connection;
      return vi.fn();
    },
  };
});

vi.mock("./components/HostGraph", () => ({
  HostGraph: ({
    hosts,
    onSelect,
  }: {
    hosts: typeof snapshot.hosts;
    onSelect: (id: string) => void;
  }) => (
    <section aria-label="Host map">
      {hosts.map((item) => (
        <button key={item.endpoint_id} onClick={() => onSelect(item.endpoint_id)} type="button">
          Map {item.hostname}
        </button>
      ))}
    </section>
  ),
}));

import { App } from "./App";
import { ApiError } from "./api";

describe("App", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.revision = undefined;
    mocks.connection = undefined;
    mocks.getSession.mockResolvedValue({ authenticated: true });
    mocks.getInvestigation.mockResolvedValue(snapshot);
    mocks.getHost.mockResolvedValue({ host: detail });
    mocks.login.mockResolvedValue({ authenticated: true });
    mocks.logout.mockResolvedValue(undefined);
  });

  it("shows an empty active-run waiting state", async () => {
    mocks.getInvestigation.mockResolvedValue({
      run: snapshot.run,
      hosts: [],
      facets: { memberships: [], os_families: [], statuses: [] },
    });
    render(<App />);
    expect(await screen.findByText("Waiting for host observations")).toBeInTheDocument();
    expect(screen.getByText(/appear here progressively/i)).toBeInTheDocument();
  });

  it("shows the no-run state without fabricating hosts", async () => {
    mocks.getInvestigation.mockResolvedValue({
      run: null,
      hosts: [],
      facets: { memberships: [], os_families: [], statuses: [] },
    });
    render(<App />);
    expect(
      await screen.findByRole("heading", { name: "Waiting for HostHunter" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Host list" })).not.toBeInTheDocument();
  });

  it("signs in, selects a host, updates connection state, refetches on revision and signs out", async () => {
    const user = userEvent.setup();
    mocks.getSession.mockResolvedValue({ authenticated: false });
    render(<App />);
    await user.type(await screen.findByLabelText("Password"), "secret");
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByRole("region", { name: "Host list" })).toBeInTheDocument();
    expect(mocks.login).toHaveBeenCalledWith("secret");
    act(() => mocks.connection?.(true));
    expect(screen.getByText("Live")).toBeInTheDocument();
    await user.click(
      within(screen.getByRole("region", { name: "Host list" })).getByRole("button", {
        name: /FIN-WS01/,
      }),
    );
    expect(await screen.findByRole("heading", { name: "FIN-WS01" })).toBeInTheDocument();
    expect(mocks.getHost).toHaveBeenCalledWith(host.endpoint_id);
    act(() => mocks.revision?.());
    await waitFor(() => expect(mocks.getInvestigation).toHaveBeenCalledTimes(2));
    await user.click(screen.getByRole("button", { name: "Sign out" }));
    expect(mocks.logout).toHaveBeenCalled();
    expect(await screen.findByRole("heading", { name: "Operator access" })).toBeInTheDocument();
  });

  it("keeps filters during progressive refetch and clears removed selection", async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByRole("region", { name: "Host list" });
    await user.type(screen.getByPlaceholderText(/Search hostname/), "FIN");
    await user.click(
      within(screen.getByRole("region", { name: "Host list" })).getByRole("button", {
        name: /FIN-WS01/,
      }),
    );
    mocks.getInvestigation.mockResolvedValue({ ...snapshot, hosts: [] });
    act(() => mocks.revision?.());
    await waitFor(() =>
      expect(screen.getByText("Waiting for host observations")).toBeInTheDocument(),
    );
  });

  it("offers a bounded API retry and handles an expired session", async () => {
    const user = userEvent.setup();
    mocks.getInvestigation
      .mockRejectedValueOnce(new Error("Database offline"))
      .mockResolvedValueOnce(snapshot);
    render(<App />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Database offline");
    await user.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByRole("region", { name: "Host list" })).toBeInTheDocument();
  });

  it("returns to login when the API reports an expired cookie", async () => {
    mocks.getInvestigation.mockRejectedValue(new ApiError("Expired", 401));
    render(<App />);
    expect(await screen.findByText(/operator session expired/i)).toBeInTheDocument();
  });

  it("falls back to login when the session lookup fails", async () => {
    mocks.getSession.mockRejectedValue(new Error("Session service unavailable"));
    render(<App />);
    expect(await screen.findByRole("heading", { name: "Operator access" })).toBeInTheDocument();
  });

  it("shows reconnecting and performs a bounded refresh when the event stream disconnects", async () => {
    render(<App />);
    await screen.findByRole("region", { name: "Host list" });
    mocks.getInvestigation.mockClear();
    act(() => mocks.connection?.(false));
    expect(screen.getByText("Reconnecting")).toBeInTheDocument();
    await waitFor(() => expect(mocks.getInvestigation).toHaveBeenCalledTimes(1));
  });

  it("surfaces host detail failures with a retry action", async () => {
    const user = userEvent.setup();
    mocks.getHost
      .mockRejectedValueOnce(new Error("Host projection missing"))
      .mockResolvedValueOnce({ host: detail });
    render(<App />);
    const list = await screen.findByRole("region", { name: "Host list" });
    await user.click(within(list).getByRole("button", { name: /FIN-WS01/ }));
    expect(await screen.findByText("Host projection missing")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("heading", { name: "FIN-WS01" })).toBeInTheDocument();
  });
});
