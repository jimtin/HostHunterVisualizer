import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ApiError, api, openInvestigationEvents } from "./api";
import { BrandLockup } from "./components/BrandLockup";
import { Filters } from "./components/Filters";
import { HostDetails } from "./components/HostDetails";
import { HostList } from "./components/HostList";
import { Login } from "./components/Login";
import { emptyFilters, filterHosts } from "./filterHosts";
import { formatDate } from "./format";
import type { ConnectionState, HostDetail, InvestigationSnapshot } from "./types";

type AuthState = "checking" | "guest" | "authenticated" | "expired";

const HostGraph = lazy(async () => {
  const module = await import("./components/HostGraph");
  return { default: module.HostGraph };
});

export function App() {
  const [auth, setAuth] = useState<AuthState>("checking");
  const [snapshot, setSnapshot] = useState<InvestigationSnapshot | null>(null);
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState("");
  const [connection, setConnection] = useState<ConnectionState>("offline");
  const [filters, setFilters] = useState(emptyFilters);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<HostDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [detailRetry, setDetailRetry] = useState(0);
  const [graphError, setGraphError] = useState(false);
  const [compact, setCompact] = useState(false);
  const [rosterOpen, setRosterOpen] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const refreshInFlight = useRef(false);
  const hasSnapshot = useRef(false);
  const rosterTriggerRef = useRef<HTMLButtonElement>(null);
  const detailsTriggerRef = useRef<HTMLButtonElement>(null);
  const detailReturnRef = useRef<HTMLElement | null>(null);

  const restoreDetailFocus = useCallback(() => {
    const requested = detailReturnRef.current;
    const target = requested?.closest("[hidden]") ? detailsTriggerRef.current : requested;
    (target ?? detailsTriggerRef.current)?.focus();
  }, []);

  const expire = useCallback(() => {
    setAuth("expired");
    setSnapshot(null);
    hasSnapshot.current = false;
    setDetail(null);
    setConnection("offline");
  }, []);

  const loadSnapshot = useCallback(async () => {
    if (refreshInFlight.current) return;
    refreshInFlight.current = true;
    setLoading((current) => current || !hasSnapshot.current);
    try {
      const next = await api.getInvestigation();
      hasSnapshot.current = true;
      setSnapshot(next);
      setApiError("");
      setSelectedId((current) =>
        current && next.hosts.some((host) => host.endpoint_id === current) ? current : null,
      );
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) expire();
      else
        setApiError(
          error instanceof Error ? error.message : "The investigation could not be loaded.",
        );
    } finally {
      refreshInFlight.current = false;
      setLoading(false);
    }
  }, [expire]);

  useEffect(() => {
    let active = true;
    api
      .getSession()
      .then((session) => active && setAuth(session.authenticated ? "authenticated" : "guest"))
      .catch(() => active && setAuth("guest"));
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!window.matchMedia) return;
    const query = window.matchMedia("(max-width: 1279px)");
    const update = () => {
      setCompact(query.matches);
      if (!query.matches) {
        setRosterOpen(false);
        setDetailsOpen(false);
      }
    };
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!compact || (!rosterOpen && !detailsOpen)) return;
    const dismiss = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      if (rosterOpen) {
        setRosterOpen(false);
        requestAnimationFrame(() => rosterTriggerRef.current?.focus());
      } else {
        setDetailsOpen(false);
        requestAnimationFrame(restoreDetailFocus);
      }
    };
    document.addEventListener("keydown", dismiss);
    return () => document.removeEventListener("keydown", dismiss);
  }, [compact, detailsOpen, restoreDetailFocus, rosterOpen]);

  useEffect(() => {
    if (auth !== "authenticated") return;
    void loadSnapshot();
  }, [auth, loadSnapshot]);

  useEffect(() => {
    if (auth !== "authenticated") return;
    setConnection("reconnecting");
    return openInvestigationEvents(
      () => void loadSnapshot(),
      (connected) => {
        setConnection(connected ? "connected" : "reconnecting");
        if (!connected) void loadSnapshot();
      },
    );
  }, [auth, loadSnapshot]);

  useEffect(() => {
    if (!selectedId || auth !== "authenticated") {
      setDetail(null);
      setDetailError("");
      return;
    }
    let active = true;
    setDetailLoading(detailRetry >= 0);
    setDetailError("");
    api
      .getHost(selectedId)
      .then(({ host }) => active && setDetail(host))
      .catch((error) => {
        if (!active) return;
        if (error instanceof ApiError && error.status === 401) expire();
        else
          setDetailError(
            error instanceof Error ? error.message : "Host details could not be loaded.",
          );
      })
      .finally(() => active && setDetailLoading(false));
    return () => {
      active = false;
    };
  }, [auth, detailRetry, expire, selectedId]);

  const filteredHosts = useMemo(
    () => filterHosts(snapshot?.hosts ?? [], filters),
    [filters, snapshot?.hosts],
  );

  const login = useCallback(async (password: string) => {
    await api.login(password);
    setAuth("authenticated");
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } finally {
      setAuth("guest");
      setSnapshot(null);
      hasSnapshot.current = false;
      setDetail(null);
      setFilters(emptyFilters);
      setSelectedId(null);
      setRosterOpen(false);
      setDetailsOpen(false);
    }
  }, []);

  const graphFailed = useCallback(() => setGraphError(true), []);

  const selectHost = useCallback(
    (endpointId: string) => {
      detailReturnRef.current = document.activeElement as HTMLElement | null;
      setSelectedId(endpointId);
      if (compact) {
        setRosterOpen(false);
        setDetailsOpen(true);
      }
    },
    [compact],
  );

  const closeRoster = useCallback(() => {
    setRosterOpen(false);
    requestAnimationFrame(() => rosterTriggerRef.current?.focus());
  }, []);

  const closeDetails = useCallback(() => {
    setDetailsOpen(false);
    requestAnimationFrame(restoreDetailFocus);
  }, [restoreDetailFocus]);

  if (auth === "checking") {
    return (
      <main className="boot-screen" aria-label="Loading HostHunter Visualizer">
        <div className="spinner" />
      </main>
    );
  }
  if (auth === "guest" || auth === "expired") {
    return <Login expired={auth === "expired"} onLogin={login} />;
  }

  return (
    <main className="console-shell">
      <header className="console-header">
        <BrandLockup compact />
        {snapshot?.run && snapshot.hosts.length > 0 ? (
          <Filters filters={filters} hosts={snapshot.hosts} onChange={setFilters} />
        ) : (
          <div className="header-placeholder">Local investigation console</div>
        )}
        <div className="header-status">
          <div className="run-summary">
            <div>
              <span>Active mission</span>
              <strong title={snapshot?.run?.collection_run_id}>
                {snapshot?.run?.collection_run_id ?? "Waiting for HostHunter"}
              </strong>
            </div>
            {snapshot?.run && (
              <small>
                Started {formatDate(snapshot.run.started_at)} · rev {snapshot.run.revision}
              </small>
            )}
          </div>
          <span className={`connection connection-${connection}`} role="status">
            <i />
            {connection === "connected"
              ? "Live"
              : connection === "reconnecting"
                ? "Reconnecting"
                : "Offline"}
          </span>
          <button className="button button-ghost" onClick={() => void logout()} type="button">
            Sign out
          </button>
        </div>
      </header>

      {apiError && (
        <div className="api-banner" role="alert">
          <span>
            <strong>Investigation API unavailable.</strong> {apiError}
          </span>
          <button
            className="button button-secondary"
            onClick={() => void loadSnapshot()}
            type="button"
          >
            Retry
          </button>
        </div>
      )}

      {loading && !snapshot ? (
        <section className="full-state" aria-live="polite">
          <div className="spinner" />
          <h2>Loading active investigation</h2>
        </section>
      ) : !snapshot?.run ? (
        <section className="full-state">
          <div className="state-icon" aria-hidden="true">
            ◎
          </div>
          <p className="eyebrow">Ready for collection</p>
          <h2>Waiting for HostHunter</h2>
          <p>
            Start a collection run in HostHunter. This console will reset to the new empty run and
            populate as host observations arrive.
          </p>
        </section>
      ) : snapshot.hosts.length === 0 ? (
        <section className="full-state">
          <div className="pulse-rings" aria-hidden="true">
            <span />
            <span />
          </div>
          <p className="eyebrow">Run active</p>
          <h2>Waiting for host observations</h2>
          <p>
            The collection run is active. Hosts will appear here progressively without a page
            refresh.
          </p>
        </section>
      ) : (
        <div className="workspace">
          <HostList
            compact={compact}
            hosts={filteredHosts}
            onClose={closeRoster}
            onSelect={selectHost}
            onViewAll={() => setFilters(emptyFilters)}
            open={rosterOpen}
            selectedId={selectedId}
            total={snapshot.hosts.length}
          />
          {graphError ? (
            <section className="graph-panel graph-fallback">
              <div className="state-icon error" aria-hidden="true">
                !
              </div>
              <h2>Host map unavailable</h2>
              <p>The semantic host list remains fully usable. Select a host there to continue.</p>
            </section>
          ) : (
            <Suspense
              fallback={
                <section aria-label="Host map" className="graph-panel graph-fallback">
                  <div className="spinner" />
                  <p>Loading host map…</p>
                </section>
              }
            >
              <HostGraph
                hosts={filteredHosts}
                missionId={snapshot.run.collection_run_id}
                onError={graphFailed}
                onSelect={selectHost}
                selectedId={selectedId}
              />
            </Suspense>
          )}
          <HostDetails
            compact={compact}
            detail={detail}
            error={detailError}
            loading={detailLoading}
            onClose={closeDetails}
            onRetry={() => setDetailRetry((value) => value + 1)}
            open={detailsOpen}
          />
          {compact && (
            <nav aria-label="Compact workspace panels" className="mobile-command-bar">
              <button onClick={() => setRosterOpen(true)} ref={rosterTriggerRef} type="button">
                Hosts
                <span>{filteredHosts.length}</span>
              </button>
              <button
                disabled={!selectedId}
                onClick={() => setDetailsOpen(true)}
                ref={detailsTriggerRef}
                type="button"
              >
                Details
              </button>
            </nav>
          )}
          {compact && (rosterOpen || detailsOpen) && (
            <button
              aria-label="Dismiss open panel"
              className="panel-backdrop"
              onClick={rosterOpen ? closeRoster : closeDetails}
              type="button"
            />
          )}
        </div>
      )}
    </main>
  );
}
