ALTER TABLE revision_events DROP CONSTRAINT revision_events_kind_check;
ALTER TABLE revision_events ADD CONSTRAINT revision_events_kind_check
  CHECK (kind IN ('run-activated','host-observation'));
DROP TABLE IF EXISTS process_start_projections;
DROP TABLE IF EXISTS forensic_events;
