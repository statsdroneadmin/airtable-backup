-- 002_atb_base_scoped_keys_down.sql
--
-- Down companion to 002_atb_base_scoped_keys.sql. Core runs downs in reverse
-- order on "Uninstall with Remove data", so 001's down drops the tables right
-- after this. The old narrower keys can't hold multi-base data, so rows are
-- cleared before they are restored (re-sync rebuilds everything).

DELETE FROM atb_comments;
DELETE FROM atb_attachments;
DELETE FROM atb_record_changes;
DELETE FROM atb_records;
DELETE FROM atb_schema_history;
DELETE FROM atb_tables;

DROP INDEX IF EXISTS idx_atb_schema_history_table;
CREATE INDEX IF NOT EXISTS idx_atb_schema_history_table ON atb_schema_history (table_id, captured_at DESC);
DROP INDEX IF EXISTS idx_atb_changes_record;
CREATE INDEX IF NOT EXISTS idx_atb_changes_record ON atb_record_changes (table_id, record_id, changed_at DESC);
DROP INDEX IF EXISTS idx_atb_comments_record;
CREATE INDEX IF NOT EXISTS idx_atb_comments_record ON atb_comments (table_id, record_id);
DROP INDEX IF EXISTS idx_atb_attachments_record;
CREATE INDEX IF NOT EXISTS idx_atb_attachments_record ON atb_attachments (table_id, record_id);

ALTER TABLE atb_comments DROP CONSTRAINT IF EXISTS atb_comments_pkey;
ALTER TABLE atb_comments ADD CONSTRAINT atb_comments_pkey PRIMARY KEY (comment_id);
ALTER TABLE atb_attachments DROP CONSTRAINT IF EXISTS atb_attachments_pkey;
ALTER TABLE atb_attachments ADD CONSTRAINT atb_attachments_pkey PRIMARY KEY (attachment_id);
ALTER TABLE atb_records DROP CONSTRAINT IF EXISTS atb_records_pkey;
ALTER TABLE atb_records ADD CONSTRAINT atb_records_pkey PRIMARY KEY (table_id, record_id);
ALTER TABLE atb_tables DROP CONSTRAINT IF EXISTS atb_tables_pkey;
ALTER TABLE atb_tables ADD CONSTRAINT atb_tables_pkey PRIMARY KEY (table_id);
