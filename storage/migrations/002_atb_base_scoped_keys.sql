-- 002_atb_base_scoped_keys.sql
--
-- Airtable keeps the SAME table IDs when a base is duplicated (record IDs
-- change). v0.1.x keyed tables by table_id alone, so duplicated bases
-- overwrote each other. Every key is now scoped by base_id.
--
-- One-time reset: rows written under the old keys can't be reliably
-- untangled (a duplicate's table rows were overwritten, and the change log
-- holds false deleted/restored pairs). Airtable is the source of truth; the
-- next sync rebuilds the whole backup. DELETE rather than TRUNCATE to stay
-- within plain DML.

DELETE FROM atb_comments;
DELETE FROM atb_attachments;
DELETE FROM atb_record_changes;
DELETE FROM atb_records;
DELETE FROM atb_schema_history;
DELETE FROM atb_tables;
DELETE FROM atb_bases;
DELETE FROM atb_runs;

ALTER TABLE atb_tables DROP CONSTRAINT IF EXISTS atb_tables_pkey;
ALTER TABLE atb_tables ADD CONSTRAINT atb_tables_pkey PRIMARY KEY (base_id, table_id);

ALTER TABLE atb_records DROP CONSTRAINT IF EXISTS atb_records_pkey;
ALTER TABLE atb_records ADD CONSTRAINT atb_records_pkey PRIMARY KEY (base_id, table_id, record_id);

ALTER TABLE atb_attachments DROP CONSTRAINT IF EXISTS atb_attachments_pkey;
ALTER TABLE atb_attachments ADD CONSTRAINT atb_attachments_pkey PRIMARY KEY (base_id, attachment_id);

ALTER TABLE atb_comments DROP CONSTRAINT IF EXISTS atb_comments_pkey;
ALTER TABLE atb_comments ADD CONSTRAINT atb_comments_pkey PRIMARY KEY (base_id, comment_id);

DROP INDEX IF EXISTS idx_atb_attachments_record;
CREATE INDEX IF NOT EXISTS idx_atb_attachments_record ON atb_attachments (base_id, table_id, record_id);
DROP INDEX IF EXISTS idx_atb_comments_record;
CREATE INDEX IF NOT EXISTS idx_atb_comments_record ON atb_comments (base_id, table_id, record_id);
DROP INDEX IF EXISTS idx_atb_changes_record;
CREATE INDEX IF NOT EXISTS idx_atb_changes_record ON atb_record_changes (base_id, table_id, record_id, changed_at DESC);
DROP INDEX IF EXISTS idx_atb_schema_history_table;
CREATE INDEX IF NOT EXISTS idx_atb_schema_history_table ON atb_schema_history (base_id, table_id, captured_at DESC);
