-- SIMAS: Sistem Manajemen Surat Sekolah
-- Migration: 000001_init_schema.down.sql

DROP TABLE IF EXISTS archive_records CASCADE;
DROP TABLE IF EXISTS activity_logs CASCADE;
DROP TABLE IF EXISTS notifications CASCADE;
DROP TABLE IF EXISTS letter_number_sequences CASCADE;
DROP TABLE IF EXISTS letter_templates CASCADE;
DROP TABLE IF EXISTS letter_approvals CASCADE;
DROP TABLE IF EXISTS disposition_updates CASCADE;
DROP TABLE IF EXISTS disposition_recipients CASCADE;
DROP TABLE IF EXISTS dispositions CASCADE;
DROP TABLE IF EXISTS letter_attachments CASCADE;
DROP TABLE IF EXISTS outgoing_letters CASCADE;
DROP TABLE IF EXISTS incoming_letters CASCADE;
DROP TABLE IF EXISTS letter_types CASCADE;
DROP TABLE IF EXISTS school_settings CASCADE;
DROP TABLE IF EXISTS refresh_tokens CASCADE;
DROP TABLE IF EXISTS users CASCADE;
