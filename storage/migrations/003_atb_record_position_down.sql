-- 003_atb_record_position_down.sql — down companion to 003_atb_record_position.sql.

DROP INDEX IF EXISTS idx_atb_records_position;
ALTER TABLE atb_records DROP COLUMN IF EXISTS position;
