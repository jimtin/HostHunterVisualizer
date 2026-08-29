\set ON_ERROR_STOP on
\timing on

DROP TABLE IF EXISTS benchmark_process_start;
CREATE UNLOGGED TABLE benchmark_process_start
  (LIKE process_start_projections INCLUDING ALL);

INSERT INTO benchmark_process_start(
  event_id,
  collection_run_id,
  endpoint_id,
  process_instance_id,
  pid,
  name,
  executable,
  command_line,
  token_elevation,
  integrity_level,
  parent_pid,
  parent_event_id,
  correlation_quality,
  occurred_at,
  evidence
)
SELECT
  md5('event:' || value)::uuid,
  '55555555-5555-4555-8555-555555555555'::uuid,
  'hh_' || repeat(chr(97 + ((value - 1) % 25)::integer), 52),
  md5('event:' || value)::uuid,
  value % 4294967295,
  'process-' || (value % 40) || '.exe',
  'C:\\Windows\\System32\\process-' || (value % 40) || '.exe',
  'process-' || (value % 40) || '.exe --synthetic=' || value,
  'limited',
  'medium',
  (value - 1) % 4294967295,
  NULL,
  'unresolved',
  '2026-01-01T00:00:00Z'::timestamptz + value * interval '1 millisecond',
  jsonb_build_object('event', jsonb_build_object('id', md5('event:' || value)))
FROM generate_series(1, 5000000) AS generated(value);

ANALYZE benchmark_process_start;

SELECT count(*) AS benchmark_rows,
       count(DISTINCT endpoint_id) AS benchmark_hosts
FROM benchmark_process_start;

EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)
SELECT event_id, pid, name, executable, command_line, occurred_at
FROM benchmark_process_start
WHERE collection_run_id = '55555555-5555-4555-8555-555555555555'::uuid
  AND endpoint_id = 'hh_' || repeat('a', 52)
  AND occurred_at >= '2026-01-01T01:00:00Z'::timestamptz
ORDER BY occurred_at DESC, event_id
LIMIT 201;

DROP TABLE benchmark_process_start;
