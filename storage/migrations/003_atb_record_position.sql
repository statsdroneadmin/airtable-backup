-- 003_atb_record_position.sql
--
-- Position of each record in Airtable's own list order (the order the API
-- returns records), rewritten on every complete or partial pass. The grid's
-- default order uses it so rows appear as they do in Airtable. NULL until the
-- first sync after this migration; the grid falls back to created time.

ALTER TABLE atb_records ADD COLUMN IF NOT EXISTS position INTEGER;
CREATE INDEX IF NOT EXISTS idx_atb_records_position ON atb_records (base_id, table_id, position);
