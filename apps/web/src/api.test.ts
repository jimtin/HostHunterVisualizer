import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, api, openInvestigationEvents } from "./api";
import { detail, snapshot } from "./test/fixtures";

describe("API client", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("uses the frozen same-origin operator and investigation contract", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ authenticated: true }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ authenticated: true }), { status: 200 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(new Response(JSON.stringify(snapshot), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ host: detail }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ items: [] }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ items: [] }), { status: 200 }));
    vi.stubGlobal("fetch", fetch);
    await expect(api.getSession()).resolves.toEqual({ authenticated: true });
    await expect(api.login("secret")).resolves.toEqual({ authenticated: true });
    await expect(api.logout()).resolves.toBeUndefined();
    await expect(api.getInvestigation()).resolves.toEqual(snapshot);
    await expect(api.getHost("id/unsafe")).resolves.toEqual({ host: detail });
    await expect(api.getProcesses("id/unsafe")).resolves.toEqual({ items: [] });
    await expect(
      api.getProcesses("id/unsafe", {
        search: "rundll32 & child",
        from: "2026-08-29T04:00:00.000Z",
        to: "2026-08-29T05:00:00.000Z",
      }),
    ).resolves.toEqual({ items: [] });
    expect(fetch.mock.calls[1]?.[1]).toMatchObject({
      method: "POST",
      body: JSON.stringify({ password: "secret" }),
    });
    expect(new Headers(fetch.mock.calls[1]?.[1]?.headers).get("Content-Type")).toBe(
      "application/json",
    );
    expect(new Headers(fetch.mock.calls[2]?.[1]?.headers).has("Content-Type")).toBe(false);
    expect(fetch.mock.calls[4]?.[0]).toBe("/api/v1/investigation/hosts/id%2Funsafe");
    expect(fetch.mock.calls[5]?.[0]).toBe(
      "/api/v1/investigation/hosts/id%2Funsafe/processes?limit=200",
    );
    expect(fetch.mock.calls[6]?.[0]).toBe(
      "/api/v1/investigation/hosts/id%2Funsafe/processes?limit=200&search=rundll32+%26+child&from=2026-08-29T04%3A00%3A00.000Z&to=2026-08-29T05%3A00%3A00.000Z",
    );
  });

  it("surfaces JSON and non-JSON HTTP errors without rendering server content", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ message: "Denied" }), { status: 401 }))
      .mockResolvedValueOnce(new Response("broken", { status: 503 }));
    vi.stubGlobal("fetch", fetch);
    await expect(api.getSession()).rejects.toEqual(new ApiError("Denied", 401));
    await expect(api.getSession()).rejects.toEqual(new ApiError("Request failed (503)", 503));
  });

  it("wires and closes the revision event stream", () => {
    const listeners = new Map<string, EventListenerOrEventListenerObject>();
    const close = vi.fn();
    class FakeEventSource {
      constructor(readonly url: string) {}
      addEventListener(name: string, listener: EventListenerOrEventListenerObject) {
        listeners.set(name, listener);
      }
      close = close;
    }
    vi.stubGlobal("EventSource", FakeEventSource);
    const revision = vi.fn();
    const connection = vi.fn();
    const stop = openInvestigationEvents(revision, connection);
    (listeners.get("open") as EventListener)(new Event("open"));
    (listeners.get("revision") as EventListener)(new Event("revision"));
    (listeners.get("error") as EventListener)(new Event("error"));
    expect(connection).toHaveBeenNthCalledWith(1, true);
    expect(connection).toHaveBeenNthCalledWith(2, false);
    expect(revision).toHaveBeenCalled();
    stop();
    expect(close).toHaveBeenCalled();
  });
});
