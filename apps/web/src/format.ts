import type { FieldResult, HostSummary, Membership } from "./types";

export function displayValue(value: unknown, fallback = "Not reported"): string {
  if (value === null || value === undefined || value === "") return fallback;
  if (Array.isArray(value)) return value.length ? value.map(String).join(", ") : fallback;
  if (typeof value === "boolean") return value ? "Yes" : "No";
  return String(value);
}

export function formatDate(value?: string): string {
  if (!value) return "Not reported";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Invalid timestamp";
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "medium",
  }).format(date);
}

export function formatBytes(value: unknown): string {
  if (typeof value !== "number" || value <= 0) return displayValue(value);
  const units = ["B", "KiB", "MiB", "GiB", "TiB"];
  const index = Math.min(Math.floor(Math.log(value) / Math.log(1024)), units.length - 1);
  return `${(value / 1024 ** index).toFixed(index > 2 ? 1 : 0)} ${units[index]}`;
}

export function membershipLabel(membership: Membership): string {
  if (membership.type === "domain") return `Domain · ${membership.name ?? "Unknown"}`;
  if (membership.type === "workgroup") return `Workgroup · ${membership.name ?? "Unknown"}`;
  if (membership.type === "none") return "No reported membership";
  return "Unknown membership";
}

export function membershipKey(membership: Membership): string {
  return `${membership.type}:${membership.name?.trim().toLocaleLowerCase() ?? "unknown"}`;
}

export function hostLabel(host: HostSummary): string {
  return host.hostname ?? host.fqdn ?? host.endpoint_id;
}

export function osFamilyLabel(value: string): string {
  const labels: Record<string, string> = {
    darwin: "macOS",
    linux: "Linux",
    macos: "macOS",
    windows: "Windows",
  };
  return labels[value.toLocaleLowerCase()] ?? value;
}

export function fieldAbsence(field: string, results: FieldResult[] = []): string {
  const result = results.find((candidate) => candidate.field === field);
  if (!result) return "Not reported";
  const labels: Record<string, string> = {
    access_denied: "Access denied",
    collection_failed: "Collection failed",
    not_applicable: "Not applicable",
    not_reported: "Not reported",
    unsupported: "Unsupported",
  };
  return labels[result.status] ?? "Not reported";
}
