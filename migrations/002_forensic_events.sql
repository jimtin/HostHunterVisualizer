CREATE TABLE forensic_events (
  event_id uuid PRIMARY KEY,
  collection_run_id uuid NOT NULL REFERENCES collection_runs(collection_run_id) ON DELETE CASCADE,
  endpoint_id text NOT NULL CHECK (endpoint_id ~ '^hh_[a-z2-7]{52}$'),
  event_type text NOT NULL,
  schema_version text NOT NULL,
  occurred_at timestamptz NOT NULL,
  source_provider text NOT NULL,
  source_channel text NOT NULL,
  source_event_code text NOT NULL,
  source_event_version integer NOT NULL,
  source_record_id text NOT NULL,
  request_sha256 char(64) NOT NULL,
  request_body bytea NOT NULL,
  document jsonb NOT NULL,
  processing_state text NOT NULL DEFAULT 'pending'
    CHECK (processing_state IN ('pending','processing','completed','retryable_failure','terminal_failure')),
  processing_attempts integer NOT NULL DEFAULT 0 CHECK (processing_attempts >= 0),
  processing_error_code text,
  next_attempt_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  received_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE UNIQUE INDEX forensic_events_source_identity
  ON forensic_events(collection_run_id, endpoint_id, source_provider, source_channel, source_record_id);
CREATE INDEX forensic_events_processing_queue
  ON forensic_events(next_attempt_at, received_at) WHERE processing_state IN ('pending','retryable_failure');
CREATE INDEX forensic_events_run_host_time
  ON forensic_events(collection_run_id, endpoint_id, occurred_at DESC, event_id);

CREATE TABLE process_start_projections (
  event_id uuid PRIMARY KEY REFERENCES forensic_events(event_id) ON DELETE CASCADE,
  collection_run_id uuid NOT NULL REFERENCES collection_runs(collection_run_id) ON DELETE CASCADE,
  endpoint_id text NOT NULL,
  process_instance_id uuid NOT NULL UNIQUE,
  pid bigint NOT NULL CHECK (pid BETWEEN 0 AND 4294967295),
  name text NOT NULL,
  executable text NOT NULL,
  command_line text,
  token_elevation text NOT NULL,
  integrity_level text,
  parent_pid bigint NOT NULL CHECK (parent_pid BETWEEN 0 AND 4294967295),
  parent_event_id uuid REFERENCES process_start_projections(event_id) ON DELETE SET NULL,
  correlation_quality text NOT NULL CHECK (correlation_quality IN ('derived','unresolved')),
  occurred_at timestamptz NOT NULL,
  evidence jsonb NOT NULL
);
CREATE INDEX process_start_run_host_time
  ON process_start_projections(collection_run_id, endpoint_id, occurred_at DESC, event_id);
CREATE INDEX process_start_parent_candidates
  ON process_start_projections(collection_run_id, endpoint_id, pid, occurred_at DESC);

ALTER TABLE revision_events DROP CONSTRAINT revision_events_kind_check;
ALTER TABLE revision_events ADD CONSTRAINT revision_events_kind_check
  CHECK (kind IN ('run-activated','host-observation','forensic-event','process-projection'));
