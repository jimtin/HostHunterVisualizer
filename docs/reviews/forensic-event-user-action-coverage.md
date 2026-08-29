# Forensic Event User-Action Coverage Review

Date: 2026-08-29
Scope: unified forensic ingest plus selected-host process investigation
Verdict before implementation: **CONDITIONAL**
Verdict after focused test additions: **READY FOR CONTAINER GATE**

## Contract

The producer has no browser role. It submits one registered canonical event to
the unified authenticated endpoint. The local authenticated operator selects a
host, opens Processes, searches or bounds the time window, selects a process,
inspects canonical evidence, refreshes, and expands preserved failure evidence.
The semantic result list is the accessible alternative to both canvases.

## Action Matrix

| Action/state | Unit evidence | Integration evidence | Browser evidence | Status |
| --- | --- | --- | --- | --- |
| Submit valid 4688 v0/v1/v2 | Registry and route tests | Immutable create and receipt | Indirect through seeded journey | implemented |
| Replay/conflict/invalid/native input | Route and registry branches | Event/source identity conflict | Not a browser action | implemented |
| Open Processes | HostDetails tab keyboard/pointer test | Authenticated bounded read | E2E-21 | implemented |
| Pan/zoom ancestry | Circular Cytoscape configuration and label policy | Not applicable | E2E-21 plus seven-viewport render | implemented |
| Search and time-bound starts | ProcessActivity state test | Indexed query bounds | E2E-22 | implemented |
| Select a start and inspect JSON | Component selection/evidence test | Projection serialization | E2E-22 | implemented |
| Refresh a bounded window | Component refresh test | Read endpoint | E2E-22 | implemented |
| Loading/empty/read error/retry | ProcessActivity state test | Problem response contract | Existing resilience plus component proof | implemented |
| Pending/retrying/terminal failure | ProcessActivity state test | Restart, retry, terminal evidence | E2E-23 | implemented |
| Keyboard-only evidence path | Tab and semantic button tests | Not applicable | E2E-21/22/23 and accessibility matrix | implemented |
| Unsupported upload/import/control | Feature-boundary assertions | Unsupported routes remain absent | E2E-14 | implemented |

## Responsive And Accessibility Proof Required

The process workspace must pass the existing seven exact viewports, viewport
containment, horizontal-overflow, and WCAG A/AA checks. Long process names,
paths, command lines, event IDs, and JSON must wrap or scroll inside bounded
panels. Cytoscape labels are external to circular nodes, included in layout
dimensions, and hidden below the semantic zoom threshold; full text remains in
the semantic list and evidence pane.

## Parallel Work

Parallel agents were not used for this implementation. Current tool policy did
not authorize delegation; the same boundaries were handled serially by the
primary agent.
