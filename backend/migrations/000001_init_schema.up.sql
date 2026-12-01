-- SIMAS: Sistem Manajemen Surat Sekolah
-- Migration: 000001_init_schema.up.sql
-- Target Database: PostgreSQL 14+

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Users Table
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(150) NOT NULL,
    nip VARCHAR(30),
    role VARCHAR(30) NOT NULL CHECK (role IN ('admin', 'principal', 'staff')),
    department VARCHAR(100),
    phone VARCHAR(25),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMP WITH TIME ZONE NULL
);

CREATE INDEX idx_users_role ON users(role);
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_username ON users(username);
CREATE INDEX idx_users_deleted_at ON users(deleted_at);

-- 2. Refresh Tokens Table (Secure Session & Rotation)
CREATE TABLE IF NOT EXISTS refresh_tokens (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash VARCHAR(255) NOT NULL,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    revoked BOOLEAN DEFAULT FALSE,
    user_agent VARCHAR(255),
    ip_address VARCHAR(45),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_refresh_tokens_user_id ON refresh_tokens(user_id);
CREATE INDEX idx_refresh_tokens_token_hash ON refresh_tokens(token_hash);

-- 3. School Settings Table
CREATE TABLE IF NOT EXISTS school_settings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_name VARCHAR(200) NOT NULL,
    npsn VARCHAR(20) NOT NULL,
    address TEXT NOT NULL,
    village VARCHAR(100),
    district VARCHAR(100),
    city VARCHAR(100) NOT NULL,
    province VARCHAR(100) NOT NULL,
    postal_code VARCHAR(10),
    phone VARCHAR(30),
    email VARCHAR(100),
    website VARCHAR(150),
    principal_name VARCHAR(150) NOT NULL,
    principal_nip VARCHAR(30),
    logo_url TEXT,
    letterhead_header TEXT,
    letterhead_footer TEXT,
    number_format_incoming VARCHAR(100) DEFAULT '{seq}/AGD/{month_rom}/{year}',
    number_format_outgoing VARCHAR(100) DEFAULT '{seq}/SMKN46/{dept}/{month_rom}/{year}',
    timezone VARCHAR(50) DEFAULT 'Asia/Jakarta',
    retention_period_years INT DEFAULT 5,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 4. Letter Types / Categories Table
CREATE TABLE IF NOT EXISTS letter_types (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    code VARCHAR(20) UNIQUE NOT NULL,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_letter_types_code ON letter_types(code);

-- 5. Incoming Letters Table
CREATE TABLE IF NOT EXISTS incoming_letters (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    agenda_number VARCHAR(100) UNIQUE NOT NULL,
    letter_number VARCHAR(150) NOT NULL,
    letter_date DATE NOT NULL,
    received_date DATE NOT NULL,
    sender_name VARCHAR(150) NOT NULL,
    sender_organization VARCHAR(150),
    sender_address TEXT,
    subject VARCHAR(255) NOT NULL,
    letter_type_id UUID REFERENCES letter_types(id) ON DELETE SET NULL,
    urgency VARCHAR(20) NOT NULL CHECK (urgency IN ('biasa', 'penting', 'segera')),
    summary TEXT,
    file_path TEXT,
    file_name VARCHAR(255),
    file_size BIGINT,
    mime_type VARCHAR(100),
    recorded_by UUID NOT NULL REFERENCES users(id),
    status VARCHAR(50) NOT NULL DEFAULT 'baru_diterima' CHECK (status IN ('baru_diterima', 'menunggu_disposisi', 'didisposisikan', 'sedang_ditindaklanjuti', 'selesai', 'diarsipkan')),
    internal_notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMP WITH TIME ZONE NULL
);

CREATE INDEX idx_incoming_letters_agenda_number ON incoming_letters(agenda_number);
CREATE INDEX idx_incoming_letters_letter_date ON incoming_letters(letter_date);
CREATE INDEX idx_incoming_letters_received_date ON incoming_letters(received_date);
CREATE INDEX idx_incoming_letters_status ON incoming_letters(status);
CREATE INDEX idx_incoming_letters_urgency ON incoming_letters(urgency);
CREATE INDEX idx_incoming_letters_sender ON incoming_letters(sender_name);
CREATE INDEX idx_incoming_letters_deleted_at ON incoming_letters(deleted_at);

-- 6. Outgoing Letters Table
CREATE TABLE IF NOT EXISTS outgoing_letters (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    reference_number VARCHAR(150) UNIQUE,
    draft_number VARCHAR(100) UNIQUE NOT NULL,
    creation_date DATE NOT NULL,
    issued_date DATE,
    letter_type_id UUID REFERENCES letter_types(id) ON DELETE SET NULL,
    subject VARCHAR(255) NOT NULL,
    recipient_name VARCHAR(150) NOT NULL,
    recipient_organization VARCHAR(150),
    recipient_address TEXT,
    content TEXT NOT NULL,
    creator_id UUID NOT NULL REFERENCES users(id),
    reviewer_id UUID REFERENCES users(id),
    approver_id UUID REFERENCES users(id),
    status VARCHAR(50) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'diajukan', 'diperiksa_tu', 'menunggu_persetujuan', 'disetujui', 'perlu_revisi', 'ditolak', 'diterbitkan', 'diarsipkan')),
    revision_notes TEXT,
    rejection_notes TEXT,
    file_path TEXT,
    file_name VARCHAR(255),
    is_template_generated BOOLEAN DEFAULT FALSE,
    template_id UUID,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMP WITH TIME ZONE NULL
);

CREATE INDEX idx_outgoing_letters_reference_number ON outgoing_letters(reference_number);
CREATE INDEX idx_outgoing_letters_status ON outgoing_letters(status);
CREATE INDEX idx_outgoing_letters_creator_id ON outgoing_letters(creator_id);
CREATE INDEX idx_outgoing_letters_creation_date ON outgoing_letters(creation_date);
CREATE INDEX idx_outgoing_letters_deleted_at ON outgoing_letters(deleted_at);

-- 7. Letter Attachments Table
CREATE TABLE IF NOT EXISTS letter_attachments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    letter_id UUID NOT NULL,
    letter_category VARCHAR(20) NOT NULL CHECK (letter_category IN ('incoming', 'outgoing')),
    file_name VARCHAR(255) NOT NULL,
    file_path TEXT NOT NULL,
    file_size BIGINT NOT NULL,
    mime_type VARCHAR(100) NOT NULL,
    uploaded_by UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_letter_attachments_letter ON letter_attachments(letter_id, letter_category);

-- 8. Dispositions Table
CREATE TABLE IF NOT EXISTS dispositions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    incoming_letter_id UUID NOT NULL REFERENCES incoming_letters(id) ON DELETE CASCADE,
    sender_id UUID NOT NULL REFERENCES users(id),
    instruction TEXT NOT NULL,
    priority VARCHAR(20) NOT NULL CHECK (priority IN ('biasa', 'penting', 'segera')),
    deadline DATE,
    status VARCHAR(50) NOT NULL DEFAULT 'menunggu_tindak_lanjut' CHECK (status IN ('menunggu_tindak_lanjut', 'dalam_proses', 'selesai')),
    completion_notes TEXT,
    completed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_dispositions_incoming_letter_id ON dispositions(incoming_letter_id);
CREATE INDEX idx_dispositions_sender_id ON dispositions(sender_id);
CREATE INDEX idx_dispositions_status ON dispositions(status);
CREATE INDEX idx_dispositions_deadline ON dispositions(deadline);

-- 9. Disposition Recipients Table (Multi-Recipient Assignment)
CREATE TABLE IF NOT EXISTS disposition_recipients (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    disposition_id UUID NOT NULL REFERENCES dispositions(id) ON DELETE CASCADE,
    recipient_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    recipient_role VARCHAR(50),
    status VARCHAR(30) NOT NULL DEFAULT 'belum_dibaca' CHECK (status IN ('belum_dibaca', 'sedang_dikerjakan', 'selesai')),
    read_at TIMESTAMP WITH TIME ZONE,
    completed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX uq_disposition_recipient ON disposition_recipients(disposition_id, recipient_id);
CREATE INDEX idx_disposition_recipients_recipient ON disposition_recipients(recipient_id);

-- 10. Disposition Updates / Follow-up notes Table
CREATE TABLE IF NOT EXISTS disposition_updates (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    disposition_id UUID NOT NULL REFERENCES dispositions(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id),
    note TEXT NOT NULL,
    attachment_path TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_disposition_updates_disposition ON disposition_updates(disposition_id);

-- 11. Letter Approvals Audit Table
CREATE TABLE IF NOT EXISTS letter_approvals (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    outgoing_letter_id UUID NOT NULL REFERENCES outgoing_letters(id) ON DELETE CASCADE,
    approver_id UUID NOT NULL REFERENCES users(id),
    action VARCHAR(50) NOT NULL CHECK (action IN ('submit', 'review', 'approve', 'request_revision', 'reject', 'issue')),
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_letter_approvals_outgoing ON letter_approvals(outgoing_letter_id);

-- 12. Letter Templates Table
CREATE TABLE IF NOT EXISTS letter_templates (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    code VARCHAR(50) UNIQUE NOT NULL,
    name VARCHAR(150) NOT NULL,
    category VARCHAR(50) NOT NULL,
    body_template TEXT NOT NULL,
    default_variables JSONB,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 13. Concurrency-Safe Sequence Counters
CREATE TABLE IF NOT EXISTS letter_number_sequences (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    sequence_year INT NOT NULL,
    sequence_type VARCHAR(50) NOT NULL,
    current_number INT NOT NULL DEFAULT 0,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_sequence_year_type UNIQUE (sequence_year, sequence_type)
);

-- 14. Notifications Table
CREATE TABLE IF NOT EXISTS notifications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(150) NOT NULL,
    message TEXT NOT NULL,
    type VARCHAR(50) NOT NULL,
    reference_id UUID,
    reference_type VARCHAR(50),
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_notifications_user_unread ON notifications(user_id, is_read);

-- 15. Activity / Audit Logs Table
CREATE TABLE IF NOT EXISTS activity_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    action VARCHAR(100) NOT NULL,
    entity_type VARCHAR(50) NOT NULL,
    entity_id UUID,
    description TEXT NOT NULL,
    ip_address VARCHAR(45),
    user_agent VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_activity_logs_user ON activity_logs(user_id);
CREATE INDEX idx_activity_logs_entity ON activity_logs(entity_type, entity_id);
CREATE INDEX idx_activity_logs_created ON activity_logs(created_at);

-- 16. Archive Records Table
CREATE TABLE IF NOT EXISTS archive_records (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    letter_type VARCHAR(20) NOT NULL CHECK (letter_type IN ('incoming', 'outgoing')),
    letter_id UUID NOT NULL,
    archive_code VARCHAR(100) UNIQUE NOT NULL,
    box_number VARCHAR(50),
    shelf_number VARCHAR(50),
    year INT NOT NULL,
    retention_period_years INT DEFAULT 5,
    expiry_date DATE,
    status VARCHAR(30) DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'disposed')),
    archived_by UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMP WITH TIME ZONE NULL
);

CREATE INDEX idx_archive_records_letter ON archive_records(letter_type, letter_id);
CREATE INDEX idx_archive_records_year ON archive_records(year);
CREATE INDEX idx_archive_records_status ON archive_records(status);

-- Seed Initial School Setting and Letter Types
INSERT INTO school_settings (
    id, school_name, npsn, address, village, district, city, province, postal_code,
    phone, email, website, principal_name, principal_nip, letterhead_header, letterhead_footer,
    timezone, retention_period_years
) VALUES (
    'a0000000-0000-0000-0000-000000000001',
    'SEKOLAH MENENGAH KEJURUAN NEGERI 46 JAKARTA',
    '20103785',
    'Jl. B7. Cipinang Pulo, Cipinang Besar Utara, Jatinegara, Jakarta Timur',
    'Cipinang Besar Utara',
    'Jatinegara',
    'Jakarta Timur',
    'DKI Jakarta',
    '13410',
    '(021) 8195127',
    'smkn46jakarta@gmail.com',
    'http://smkn46jakarta.sch.id',
    'Osda Ida Perida Manurung',
    '197103092008012016',
    'PEMERINTAH PROVINSI DAERAH KHUSUS IBUKOTA JAKARTA\nDINAS PENDIDIKAN\nSEKOLAH MENENGAH KEJURUAN NEGERI 46 JAKARTA',
    'Disiplin, Terampil, Mandiri, Berakhlak Mulia',
    'Asia/Jakarta',
    5
) ON CONFLICT DO NOTHING;

INSERT INTO letter_types (id, code, name, description) VALUES
    ('b0000000-0000-0000-0000-000000000001', 'UND', 'Surat Undangan', 'Undangan rapat dinas, pertemuan komite, acara resmi sekolah'),
    ('b0000000-0000-0000-0000-000000000002', 'STG', 'Surat Tugas', 'Penugasan guru dan tenaga kependidikan untuk diklat, bimtek, pengawas ujian'),
    ('b0000000-0000-0000-0000-000000000003', 'PBT', 'Surat Pemberitahuan', 'Pemberitahuan libur, jadwal ujian, sumbangan pendidikan'),
    ('b0000000-0000-0000-0000-000000000004', 'PMH', 'Surat Permohonan', 'Permohonan bantuan fasilitas, narasumber, studi tiru'),
    ('b0000000-0000-0000-0000-000000000005', 'SKT', 'Surat Keterangan', 'Keterangan siswa aktif, rekomendasi beasiswa, keterangan kerja guru'),
    ('b0000000-0000-0000-0000-000000000006', 'RKM', 'Surat Rekomendasi', 'Rekomendasi beasiswa kuliah, perlombaan akademik'),
    ('b0000000-0000-0000-0000-000000000007', 'SK', 'Surat Keputusan (SK)', 'SK pembagian tugas guru, panitia PPDB, kepengurusan OSIS'),
    ('b0000000-0000-0000-0000-000000000008', 'EDR', 'Surat Edaran', 'Surat edaran internal bagi dewan guru dan siswa'),
    ('b0000000-0000-0000-0000-000000000009', 'PNG', 'Surat Pengantar', 'Pengantar dokumen berkas dinas, usulan kenaikan pangkat')
ON CONFLICT (code) DO NOTHING;
