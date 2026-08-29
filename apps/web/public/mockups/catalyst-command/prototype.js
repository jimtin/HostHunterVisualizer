const hosts = {
  "lab-ws-01": {
    hostname: "LAB-WS-01",
    membership: "LAB.EXAMPLE",
    status: "live",
    os: "Windows 11 Pro",
    version: "24H2 · Build 26100",
    rawVersion: "10.0.26100",
    endpointId: "EP-LAB-001",
    collectedAt: "2026-08-29 14:31:42 AEST",
    observedAt: "2026-08-29T04:31:42.000Z",
    collectionStatus: "Complete",
    osType: "windows",
  },
  "lab-ws-02": {
    hostname: "LAB-WS-02",
    membership: "LAB.EXAMPLE",
    status: "live",
    os: "Windows 11 Pro",
    version: "24H2 · Build 26100",
    rawVersion: "10.0.26100",
    endpointId: "EP-LAB-002",
    collectedAt: "2026-08-29 14:32:10 AEST",
    observedAt: "2026-08-29T04:32:10.000Z",
    collectionStatus: "Complete",
    osType: "windows",
  },
  "lab-ws-03": {
    hostname: "LAB-WS-03",
    membership: "LAB.EXAMPLE",
    status: "live",
    os: "Windows 11 Enterprise",
    version: "24H2 · Build 26100",
    rawVersion: "10.0.26100",
    endpointId: "EP-LAB-003",
    collectedAt: "2026-08-29 14:32:28 AEST",
    observedAt: "2026-08-29T04:32:28.000Z",
    collectionStatus: "Complete",
    osType: "windows",
  },
  "dev-ws-01": {
    hostname: "DEV-WS-01",
    membership: "DEV.EXAMPLE",
    status: "live",
    os: "Windows 11 Pro",
    version: "24H2 · Build 26100",
    rawVersion: "10.0.26100",
    endpointId: "EP-DEV-001",
    collectedAt: "2026-08-29 14:30:18 AEST",
    observedAt: "2026-08-29T04:30:18.000Z",
    collectionStatus: "Complete",
    osType: "windows",
  },
  "dev-srv-01": {
    hostname: "DEV-SRV-01",
    membership: "DEV.EXAMPLE",
    status: "live",
    os: "Windows Server 2025 Standard",
    version: "24H2 · Build 26100",
    rawVersion: "10.0.26100",
    endpointId: "EP-DEV-010",
    collectedAt: "2026-08-29 14:30:44 AEST",
    observedAt: "2026-08-29T04:30:44.000Z",
    collectionStatus: "Complete",
    osType: "windows",
  },
  "build-agent-01": {
    hostname: "BUILD-AGENT-01",
    membership: "DEV.EXAMPLE",
    status: "offline",
    os: "Ubuntu 24.04.3 LTS",
    version: "Kernel 6.8.0-79-generic",
    rawVersion: "24.04",
    endpointId: "EP-DEV-021",
    collectedAt: "2026-08-29 13:58:02 AEST",
    observedAt: "2026-08-29T03:58:02.000Z",
    collectionStatus: "Unavailable",
    osType: "linux",
  },
  "ops-ws-01": {
    hostname: "OPS-WS-01",
    membership: "OPS.EXAMPLE",
    status: "warning",
    os: "Windows 10 Enterprise",
    version: "22H2 · Build 19045",
    rawVersion: "10.0.19045",
    endpointId: "EP-OPS-001",
    collectedAt: "2026-08-29 14:28:15 AEST",
    observedAt: "2026-08-29T04:28:15.000Z",
    collectionStatus: "Partial",
    osType: "windows",
  },
  "ops-srv-01": {
    hostname: "OPS-SRV-01",
    membership: "OPS.EXAMPLE",
    status: "critical",
    os: "Windows Server 2022 Standard",
    version: "21H2 · Build 20348",
    rawVersion: "10.0.20348",
    endpointId: "EP-OPS-010",
    collectedAt: "2026-08-29 14:27:39 AEST",
    observedAt: "2026-08-29T04:27:39.000Z",
    collectionStatus: "Failed",
    osType: "windows",
  },
  "files-srv-01": {
    hostname: "FILES-SRV-01",
    membership: "LAB.EXAMPLE",
    status: "live",
    os: "Windows Server 2025 Standard",
    version: "24H2 · Build 26100",
    rawVersion: "10.0.26100",
    endpointId: "EP-LAB-020",
    collectedAt: "2026-08-29 14:31:08 AEST",
    observedAt: "2026-08-29T04:31:08.000Z",
    collectionStatus: "Complete",
    osType: "windows",
  },
  "field-laptop-07": {
    hostname: "FIELD-LAPTOP-07",
    membership: "Unknown",
    status: "offline",
    os: "Windows 11 Pro",
    version: "23H2 · Build 22631",
    rawVersion: "10.0.22631",
    endpointId: "EP-FIELD-007",
    collectedAt: "2026-08-29 12:46:51 AEST",
    observedAt: "2026-08-29T02:46:51.000Z",
    collectionStatus: "Unavailable",
    osType: "windows",
  },
};

const hostListItems = [...document.querySelectorAll(".host-list-item")];
const hostNodes = [...document.querySelectorAll(".host-node")];
const filterTrigger = document.querySelector("#filter-trigger");
const filterPanel = document.querySelector("#status-filter-panel");
const searchInput = document.querySelector("#host-search");
const visibleHostCount = document.querySelector("#visible-host-count");
const activeFilterLabel = document.querySelector("#active-filter-label");
const noResults = document.querySelector("#no-results");
const hostList = document.querySelector(".host-list");
const graphField = document.querySelector("#graph-field");
const graphStage = document.querySelector("#graph-stage");
const zoomOutput = document.querySelector("#zoom-output");
const roster = document.querySelector("#host-roster");
const details = document.querySelector("#endpoint-details");
const backdrop = document.querySelector(".workspace-backdrop");
const mobileSelection = document.querySelector(".mobile-selection");
const announcement = document.querySelector(".selection-announcement");

let selectedId = "lab-ws-02";
let statusFilter = "all";
let zoom = 100;
let drawerReturnFocus = null;

function statusLabel(status) {
  return status.charAt(0).toUpperCase() + status.slice(1);
}

function isCompactLayout() {
  return window.matchMedia("(max-width: 1100px)").matches;
}

function setOperatingSystemMark(host) {
  const mark = document.querySelector("[data-detail-os-mark]");
  if (host.osType === "linux") {
    mark.className = "linux-mark";
    mark.textContent = "L";
    return;
  }
  mark.className = "windows-mark";
  mark.innerHTML = "<i></i><i></i><i></i><i></i>";
}

function updateDetails(host) {
  for (const field of document.querySelectorAll("[data-detail]")) {
    const key = field.dataset.detail;
    if (key === "status") field.textContent = statusLabel(host.status);
    else field.textContent = host[key] ?? "Unknown";
  }

  const ring = document.querySelector("[data-detail-ring]");
  ring.className = `hero-node status-ring-${host.status}`;

  const pin = document.querySelector("[data-detail-status-pin]");
  pin.className = `hero-status-pin ${host.status}`;

  const badge = document.querySelector('[data-detail="status"]');
  badge.className = `status-badge status-badge-${host.status}`;
  setOperatingSystemMark(host);
  mobileSelection.textContent = `${host.hostname} selected`;
}

function ensureSelectionMarker(node) {
  if (node.querySelector(".selection-marker")) return;
  const marker = document.createElement("span");
  marker.className = "selection-marker";
  marker.ariaHidden = "true";
  marker.textContent = "✓";
  node.prepend(marker);
}

function selectHost(id, source) {
  const host = hosts[id];
  if (!host) return;
  selectedId = id;

  for (const item of hostListItems) {
    const selected = item.dataset.hostId === id;
    item.classList.toggle("is-selected", selected);
    item.setAttribute("aria-pressed", String(selected));
  }

  for (const node of hostNodes) {
    const selected = node.dataset.hostId === id;
    node.classList.toggle("is-selected", selected);
    node.setAttribute("aria-pressed", String(selected));
    if (selected) ensureSelectionMarker(node);
  }

  updateDetails(host);
  announcement.textContent = `${host.hostname} selected. Endpoint details updated.`;

  if (isCompactLayout() && source) {
    closeDrawer(roster, false);
    openDrawer(details, source);
  }
}

function matchesCurrentFilters(item) {
  const query = searchInput.value.trim().toLocaleLowerCase();
  const queryMatch = query.length === 0 || item.dataset.search.includes(query);
  const statusMatch = statusFilter === "all" || item.dataset.status === statusFilter;
  return queryMatch && statusMatch;
}

function applyFilters() {
  const visibleIds = new Set();
  for (const item of hostListItems) {
    const visible = matchesCurrentFilters(item);
    item.hidden = !visible;
    if (visible) visibleIds.add(item.dataset.hostId);
  }

  for (const node of hostNodes) {
    node.hidden = !visibleIds.has(node.dataset.hostId);
  }

  visibleHostCount.textContent = String(visibleIds.size);
  noResults.hidden = visibleIds.size !== 0;
  hostList.hidden = visibleIds.size === 0;
  activeFilterLabel.textContent =
    statusFilter === "all" ? "All statuses" : statusLabel(statusFilter);

  const indicator = filterTrigger.querySelector(".filter-indicator");
  indicator.classList.toggle("is-inactive", statusFilter === "all" && searchInput.value === "");

  if (visibleIds.size > 0 && !visibleIds.has(selectedId)) {
    selectHost(visibleIds.values().next().value);
  }
}

function setStatusFilter(nextStatus) {
  statusFilter = nextStatus;
  for (const option of document.querySelectorAll("[data-status-filter]")) {
    option.classList.toggle("is-active", option.dataset.statusFilter === statusFilter);
  }
  applyFilters();
}

function clearFilters() {
  searchInput.value = "";
  setStatusFilter("all");
}

function openFilters() {
  filterPanel.hidden = false;
  filterTrigger.setAttribute("aria-expanded", "true");
  const activeOption = filterPanel.querySelector(".status-option.is-active");
  activeOption?.focus();
}

function closeFilters(returnFocus = true) {
  filterPanel.hidden = true;
  filterTrigger.setAttribute("aria-expanded", "false");
  if (returnFocus) filterTrigger.focus();
}

function closeOtherDrawer(panel) {
  const other = panel === roster ? details : roster;
  if (other.dataset.open === "true") closeDrawer(other, false);
}

function openDrawer(panel, trigger) {
  if (!isCompactLayout()) return;
  closeOtherDrawer(panel);
  drawerReturnFocus = trigger ?? document.activeElement;
  panel.dataset.open = "true";
  panel.inert = false;
  panel.removeAttribute("aria-hidden");
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-modal", "true");
  backdrop.classList.add("is-visible");
  backdrop.tabIndex = 0;
  panel.querySelector(".drawer-close")?.focus();
}

function closeDrawer(panel, returnFocus = true) {
  if (panel.dataset.open !== "true") return;
  panel.dataset.open = "false";
  panel.removeAttribute("role");
  panel.removeAttribute("aria-modal");
  if (isCompactLayout()) {
    panel.inert = true;
    panel.setAttribute("aria-hidden", "true");
  }
  if (roster.dataset.open !== "true" && details.dataset.open !== "true") {
    backdrop.classList.remove("is-visible");
    backdrop.tabIndex = -1;
  }
  if (returnFocus && drawerReturnFocus instanceof HTMLElement) drawerReturnFocus.focus();
}

function closeAllDrawers(returnFocus = true) {
  const returnTarget = drawerReturnFocus;
  closeDrawer(roster, false);
  closeDrawer(details, false);
  if (returnFocus && returnTarget instanceof HTMLElement) returnTarget.focus();
  drawerReturnFocus = null;
}

function syncResponsivePanels() {
  for (const panel of [roster, details]) {
    if (isCompactLayout() && panel.dataset.open !== "true") {
      panel.inert = true;
      panel.setAttribute("aria-hidden", "true");
    } else {
      panel.inert = false;
      panel.removeAttribute("aria-hidden");
    }
  }
}

function activateTab(tab) {
  const tabs = [...document.querySelectorAll('[role="tab"]')];
  for (const candidate of tabs) {
    const selected = candidate === tab;
    candidate.setAttribute("aria-selected", String(selected));
    candidate.tabIndex = selected ? 0 : -1;
    const panel = document.querySelector(`#${candidate.getAttribute("aria-controls")}`);
    panel.hidden = !selected;
  }
}

function setZoom(nextZoom) {
  zoom = Math.min(120, Math.max(80, nextZoom));
  graphField.style.setProperty("--graph-scale", String(zoom / 100));
  graphStage.dataset.zoom = String(zoom);
  zoomOutput.textContent = `${zoom}%`;
}

for (const item of hostListItems) {
  item.addEventListener("click", () => selectHost(item.dataset.hostId, item));
}

for (const node of hostNodes) {
  node.addEventListener("click", () => selectHost(node.dataset.hostId, node));
}

filterTrigger.addEventListener("click", () => {
  if (filterPanel.hidden) openFilters();
  else closeFilters();
});

for (const option of document.querySelectorAll("[data-status-filter]")) {
  option.addEventListener("click", () => setStatusFilter(option.dataset.statusFilter));
}

for (const button of document.querySelectorAll('[data-action="clear-filters"]')) {
  button.addEventListener("click", clearFilters);
}

document
  .querySelector('[data-action="close-filters"]')
  .addEventListener("click", () => closeFilters());
searchInput.addEventListener("input", applyFilters);

for (const tab of document.querySelectorAll('[role="tab"]')) {
  tab.addEventListener("click", () => activateTab(tab));
  tab.addEventListener("keydown", (event) => {
    if (!["ArrowLeft", "ArrowRight"].includes(event.key)) return;
    event.preventDefault();
    const tabs = [...document.querySelectorAll('[role="tab"]')];
    const direction = event.key === "ArrowRight" ? 1 : -1;
    const index = (tabs.indexOf(tab) + direction + tabs.length) % tabs.length;
    activateTab(tabs[index]);
    tabs[index].focus();
  });
}

document
  .querySelector('[data-action="zoom-in"]')
  .addEventListener("click", () => setZoom(zoom + 10));
document
  .querySelector('[data-action="zoom-out"]')
  .addEventListener("click", () => setZoom(zoom - 10));
document.querySelector('[data-action="reset-zoom"]').addEventListener("click", () => setZoom(100));

document.querySelector('[data-action="open-roster"]').addEventListener("click", (event) => {
  openDrawer(roster, event.currentTarget);
});
document.querySelector('[data-action="open-details"]').addEventListener("click", (event) => {
  openDrawer(details, event.currentTarget);
});
document
  .querySelector('[data-action="close-roster"]')
  .addEventListener("click", () => closeDrawer(roster));
document
  .querySelector('[data-action="close-details"]')
  .addEventListener("click", () => closeDrawer(details));
backdrop.addEventListener("click", () => closeAllDrawers());

document.addEventListener("pointerdown", (event) => {
  if (!filterPanel.hidden && !event.target.closest(".filter-wrap")) closeFilters(false);
});

document.addEventListener("keydown", (event) => {
  if (event.key === "/" && document.activeElement !== searchInput) {
    event.preventDefault();
    searchInput.focus();
    return;
  }

  if (event.key === "Escape") {
    if (!filterPanel.hidden) closeFilters();
    else closeAllDrawers();
    return;
  }

  if (event.key !== "Tab") return;
  const openPanel = [roster, details].find((panel) => panel.dataset.open === "true");
  if (!openPanel) return;
  const focusable = [
    ...openPanel.querySelectorAll(
      "button:not([hidden]), input:not([hidden]), [tabindex]:not([tabindex='-1'])",
    ),
  ].filter((element) => !element.disabled && element.getClientRects().length > 0);
  if (focusable.length === 0) return;
  const first = focusable[0];
  const last = focusable.at(-1);
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
});

window.addEventListener("resize", () => {
  if (!isCompactLayout()) closeAllDrawers(false);
  syncResponsivePanels();
});

syncResponsivePanels();
applyFilters();
selectHost(selectedId);
