# Forensic Event Replacement And Prune Review

Date: 2026-08-29
Scope: superseded dedicated process-lifecycle contract

## Behavior Map

| Surface | Prior classification | Replacement | Disposition |
| --- | --- | --- | --- |
| `/process-events/{event_id}` prose route | superseded specification only | unified `/events/{event_id}` | removed from current specifications |
| `process-lifecycle-event.v1.schema.json` | superseded, never wired to runtime | common envelope plus `process-start.v1` | removed |
| `process-stop.v1.json` | unsupported future fixture | no process-stop contract in initial registry | removed |
| Negative “no process UI/ECharts” assertion | stale acceptance test | process workspace journeys | narrowed to upload/import/control exclusions |
| Host topology | active | remains separate from selected-host process ancestry | retained |
| Host observations and run lifecycle | active | no replacement | retained unchanged |

## Replacement Evidence

Removal followed implementation of the registered schema, three Security 4688
fixtures, unified route tests, durable PostgreSQL event storage/projection, and
process browser journeys. Searches for the old route, schema name, stop fixture,
and stale negative assertion must be empty before the full gate.

## Security Result

The replacement narrows the accepted attack surface: unregistered schemas,
undeclared fields, native values, raw XML/EVTX, and arbitrary field bags fail
validation. The producer credential still has no investigation read access.
