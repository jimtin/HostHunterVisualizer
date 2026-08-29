# HostHunter Forensic Event Producer Contract v1

Status: **Normative**
Transport: UTF-8 JSON
Envelope: `schemas/forensic-event-envelope.v1.schema.json`
Initial event: `schemas/process-start.v1.schema.json`

## Boundary

HostHunter sends one already-normalized forensic CIM document to:

```text
PUT /api/v1/collection-runs/{collection_run_id}/events/{event_id}
```

The route is for forensic activities and artifacts. Collection-run activation
and host-detail observations retain their existing routes. Raw EVTX, XML,
binary evidence, encoded native values, arbitrary field bags, passwords, and
transport/archive metadata are not valid inputs.

Every request uses the producer bearer credential and
`X-HostHunter-Content-SHA256`, calculated over the exact UTF-8 request bytes.
Path identities must equal the canonical body identities. An identical retry
is a replay; reuse of an event ID with different bytes is a conflict.

## Registered event types

| Name | Version | Initial source | Status |
| --- | --- | --- | --- |
| `process.start` | `1.0.0` | Windows Security Event 4688 v0/v1/v2 | enabled |

Unregistered names and versions are rejected. Adding a forensic category
requires a schema, semantic rules, bounded fixtures, a processor, a read model,
and operator-display behavior; it never requires a new ingest route.

## Windows Security Event 4688 normalization

HostHunter, not the visualizer, parses and decodes the native event. All three
source versions map to the same canonical `process.start/1.0.0` schema.

| Native concept | Canonical field | Rule |
| --- | --- | --- |
| Event time | `@timestamp` | RFC 3339 UTC |
| New Process ID | `process.pid` | Decoded unsigned integer; native hexadecimal is not sent |
| New Process Name | `process.executable` | Complete collected path |
| Executable basename | `process.name` | HostHunter-derived canonical display name |
| Process Command Line | `process.command_line` | Complete collected value; omit only when absent/empty |
| Token Elevation Type | `process.token_elevation` | `full`, `elevated`, `limited`, or `unknown`; native message token is not sent |
| Mandatory Label | `process.integrity_level` | Canonical enum; omit before v2 or when absent |
| Creator Process ID | `process.parent.pid` | Decoded unsigned integer |
| Creator Process Name | `process.parent.executable` and `.name` | v2 only; omit when absent |
| Creator Subject | `user.*` | SID, name, domain, and decimal-string logon ID |
| Target Subject | `hosthunter.process.target_user.*` | v2 only; omit when absent/not applicable |
| Event version | `hosthunter.source.event_version` | Integer `0`, `1`, or `2` retained as provenance |
| EventRecordID | `hosthunter.source.record_id` | Stable bounded source-channel identity |

Version 0 cannot send command line, integrity level, target user, or creator
process name. Version 1 may send command line but not the v2-only fields.
Version 2 may send every canonical field. Command line remains optional because
Windows can omit it when command-line process auditing is disabled.

HostHunter must preserve every value it collected by placing it in a declared
canonical field. The contract deliberately has no `raw`, `native`, or
`additional` property. A field that has no CIM definition requires a versioned
schema change before HostHunter collects and sends it.

## Identity and absence

`event.id` must remain stable across retry and reprocessing of the same source
record. `host.id` is the stable HostHunter endpoint identity. Hostname, source
computer, PID, and EventRecordID are never substitutes for endpoint identity.

HostHunter omits source fields that were not present. It must not fabricate a
command line, target identity, parent executable, integrity level, process end,
duration, domain membership, or source-stable process GUID.

## Receipt boundary

A `created` or `replayed` receipt proves authentication, validation and durable
immutable storage. It does not prove that asynchronous correlation and visual
projection have completed. The visualizer retries projection from stored CIM
without requiring HostHunter to resend accepted evidence.
