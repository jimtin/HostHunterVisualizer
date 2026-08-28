import type { HostDetail, HostSummary, InvestigationResponse, Observation } from "./types.js";

type LatestState = {
  status: Observation["hosthunter"]["collection"]["status"];
  observedAt: string;
};

export function summarize(
  observation: Observation,
  now = new Date(),
  staleAfterSeconds = 86_400,
  latest?: LatestState,
): HostSummary {
  const hostOs = observation.host.os ?? {};
  const hhOs = observation.hosthunter.os ?? {};
  const observedAt = latest?.observedAt ?? observation["@timestamp"];
  return {
    endpoint_id: observation.host.id,
    ...(observation.host.hostname ? { hostname: observation.host.hostname } : {}),
    ...(observation.host.name ? { fqdn: observation.host.name } : {}),
    membership: { ...observation.hosthunter.membership },
    os: {
      ...(typeof hostOs.type === "string" ? { type: hostOs.type } : {}),
      ...(typeof hostOs.family === "string" ? { family: hostOs.family } : {}),
      ...(typeof hostOs.name === "string" ? { name: hostOs.name } : {}),
      ...(typeof hostOs.full === "string" ? { full: hostOs.full } : {}),
      ...(typeof hostOs.version === "string" ? { version: hostOs.version } : {}),
      ...(typeof hhOs.edition === "string" ? { edition: hhOs.edition } : {}),
      ...(typeof hhOs.build === "string" ? { build: hhOs.build } : {}),
    },
    collection_status: latest?.status ?? observation.hosthunter.collection.status,
    observed_at: observedAt,
    freshness:
      now.getTime() - new Date(observedAt).getTime() > staleAfterSeconds * 1000
        ? "stale"
        : "current",
  };
}

export function hostDetail(
  observation: Observation,
  now: Date,
  staleAfterSeconds: number,
  latest?: LatestState,
): HostDetail {
  return { summary: summarize(observation, now, staleAfterSeconds, latest), observation };
}

export function facets(hosts: HostSummary[]): InvestigationResponse["facets"] {
  return {
    memberships: [
      ...new Set(hosts.map((host) => host.membership.name ?? host.membership.type)),
    ].sort(),
    os_families: [
      ...new Set(
        hosts.map((host) => host.os.family).filter((value): value is string => Boolean(value)),
      ),
    ].sort(),
    statuses: [...new Set(hosts.map((host) => host.collection_status))].sort(),
  };
}
