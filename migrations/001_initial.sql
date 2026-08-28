CREATE TABLE collection_run_receipts (
  collection_run_id uuid PRIMARY KEY,
  request_sha256 char(64) NOT NULL,
  started_at timestamptz NOT NULL,
  activated_at timestamptz NOT NULL,
  pruned_run_count integer NOT NULL CHECK (pruned_run_count >= 0)
);

CREATE TABLE collection_runs (
  collection_run_id uuid PRIMARY KEY,
  request_sha256 char(64) NOT NULL,
  request_body bytea NOT NULL,
  started_at timestamptz NOT NULL,
  activated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  producer_name text NOT NULL,
  producer_version text NOT NULL,
  pruned_run_count integer NOT NULL DEFAULT 0 CHECK (pruned_run_count >= 0),
  is_active boolean NOT NULL DEFAULT false
);
CREATE UNIQUE INDEX collection_runs_one_active ON collection_runs (is_active) WHERE is_active;

CREATE TABLE host_observations (
  event_id uuid PRIMARY KEY,
  collection_run_id uuid NOT NULL REFERENCES collection_runs(collection_run_id) ON DELETE CASCADE,
  endpoint_id text NOT NULL CHECK (endpoint_id ~ '^hh_[a-z2-7]{52}$'),
  request_sha256 char(64) NOT NULL,
  request_body bytea NOT NULL,
  observation jsonb NOT NULL,
  observed_at timestamptz NOT NULL,
  collection_status text NOT NULL CHECK (collection_status IN ('complete','partial','unavailable','failed')),
  received_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX host_observations_run_host_time ON host_observations(collection_run_id, endpoint_id, observed_at DESC);

CREATE TABLE host_projections (
  collection_run_id uuid NOT NULL REFERENCES collection_runs(collection_run_id) ON DELETE CASCADE,
  endpoint_id text NOT NULL,
  latest_event_id uuid NOT NULL REFERENCES host_observations(event_id) ON DELETE CASCADE,
  latest_observation jsonb NOT NULL,
  latest_observed_at timestamptz NOT NULL,
  collection_status text NOT NULL CHECK (collection_status IN ('complete','partial','unavailable','failed')),
  last_usable_event_id uuid REFERENCES host_observations(event_id) ON DELETE CASCADE,
  last_usable_observation jsonb,
  last_usable_observed_at timestamptz,
  PRIMARY KEY (collection_run_id, endpoint_id)
);

CREATE TABLE operator_sessions (
  token_hash char(64) PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  expires_at timestamptz NOT NULL
);
CREATE INDEX operator_sessions_expiry ON operator_sessions(expires_at);

CREATE TABLE revision_events (
  revision bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  collection_run_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('run-activated','host-observation')),
  endpoint_id text,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX revision_events_run_revision ON revision_events(collection_run_id, revision);
