import type { HostDetail, InvestigationSnapshot, ProcessWindowResponse } from "./types";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  if (init?.body != null && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const response = await fetch(path, {
    ...init,
    credentials: "same-origin",
    headers,
  });
  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const body = (await response.json()) as { message?: string; error?: string };
      message = body.message ?? body.error ?? message;
    } catch {
      // The HTTP status remains a useful, inert error message for non-JSON responses.
    }
    throw new ApiError(message, response.status);
  }
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export const api = {
  getSession: () => request<{ authenticated: boolean }>("/api/v1/operator/session"),
  login: (password: string) =>
    request<{ authenticated: true }>("/api/v1/operator/session", {
      method: "POST",
      body: JSON.stringify({ password }),
    }),
  logout: () => request<void>("/api/v1/operator/session", { method: "DELETE" }),
  getInvestigation: () => request<InvestigationSnapshot>("/api/v1/investigation"),
  getHost: (endpointId: string) =>
    request<{ host: HostDetail }>(`/api/v1/investigation/hosts/${encodeURIComponent(endpointId)}`),
  getProcesses: (
    endpointId: string,
    filters: { search?: string; from?: string; to?: string } = {},
  ) => {
    const query = new URLSearchParams({ limit: "200" });
    if (filters.search) query.set("search", filters.search);
    if (filters.from) query.set("from", filters.from);
    if (filters.to) query.set("to", filters.to);
    return request<ProcessWindowResponse>(
      `/api/v1/investigation/hosts/${encodeURIComponent(endpointId)}/processes?${query}`,
    );
  },
};

export function openInvestigationEvents(
  onRevision: () => void,
  onConnection: (connected: boolean) => void,
): () => void {
  const source = new EventSource("/api/v1/investigation/events");
  source.addEventListener("open", () => onConnection(true));
  source.addEventListener("revision", onRevision);
  source.addEventListener("error", () => onConnection(false));
  return () => source.close();
}
