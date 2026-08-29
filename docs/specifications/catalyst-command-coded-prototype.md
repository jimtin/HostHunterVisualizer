# Catalyst Command Coded Prototype

## Purpose

Prove that the approved Concept 1 visual direction can be expressed as a real,
responsive browser interface before the production React application is
overhauled.

The prototype is an isolated review surface at
`/mockups/catalyst-command/`. It uses synthetic data and does not authenticate,
read or mutate the HostHunter Visualizer API, PostgreSQL, collection runs, or
HostHunter itself.

## Frozen visual contract

- The visible lockup is **HostHunter by Catalyst Group Solutions**.
- Concept 1 is the only design reference: near-black Catalyst surfaces, lime
  focus and selection, white and cool-grey type, circular host nodes, restrained
  glow, thin membership lines, and lime/neutral domain boundaries.
- Concept 2 cyan/violet node and cluster treatments are excluded.
- The desktop surface is a three-pane command centre: host roster, topology,
  and endpoint inspector.
- Tablet and mobile keep the topology primary while the roster becomes a drawer
  and the inspector becomes a bottom sheet.
- The mockup must not imply unsupported collection, remote access, process,
  timeline, notification, or saved-history capabilities.

## Synthetic data and truthfulness

- Every displayed endpoint is fictional and labelled as synthetic preview data.
- Lines and group boundaries mean reported domain membership only.
- `Unknown` is displayed explicitly and never inferred.
- No mock value is presented as live HostHunter evidence.

## User-action matrix

| User action | Surface | Expected behavior | Browser evidence | Status |
|---|---|---|---|---|
| Search hosts | Header search | Roster and topology show matching synthetic hosts; empty query restores them | Prototype Playwright | covered |
| Open/close filters | Header filter control | Status filter panel opens, closes, and reports its expanded state | Prototype Playwright | covered |
| Apply status filter | Filter panel | Roster/topology update and selected host remains truthful | Prototype Playwright | covered |
| Clear filters / view all | Filter panel and roster | Search and status return to the default all-host state | Prototype Playwright | covered |
| Select roster host | Host roster | Matching circular node and endpoint inspector synchronize | Prototype Playwright | covered |
| Select topology node | Host topology | Matching roster entry and endpoint inspector synchronize | Prototype Playwright | covered |
| Switch Overview/Evidence | Endpoint inspector | Only the selected tab panel is displayed | Prototype Playwright | covered |
| Zoom in/out/reset | Host topology | Visual scale changes within bounded values and reset restores 100% | Prototype Playwright | covered |
| Open/close mobile roster | Mobile command bar | Roster drawer and backdrop open and dismiss accessibly | Prototype Playwright | covered |
| Open/close mobile details | Mobile command bar / selection | Details bottom sheet opens and dismisses without page overflow | Prototype Playwright | covered |
| Keyboard activation | All controls and host selectors | Enter/Space, focus visibility, Escape dismissal, and no keyboard trap | Prototype Playwright | covered |

## Acceptance checks

- The page is made from inspectable HTML, CSS, JavaScript, and inline SVG; the
  reference image is not used as a background.
- Host nodes have equal dimensions and a circular border radius.
- Selection uses a solid double ring and text/marker treatment, not glow alone.
- The document remains within all seven required viewport dimensions; panels
  scroll or become drawers rather than making a multi-thousand-pixel page.
- WCAG A/AA automated checks return no violations on representative desktop and
  mobile states.
- Unsupported Phase 2 controls are absent.

## Parallel work decision

The main lane owns the isolated prototype files, ledger integration, and final
container proof. Read-only side lanes review brand fidelity and user-action/test
coverage so they cannot conflict with the prototype implementation.
