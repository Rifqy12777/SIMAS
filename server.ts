import express, { Request, Response, NextFunction } from 'express';
import cookieParser from 'cookie-parser';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Runtime JWT secret: read from environment or generate cryptographically random secret
const JWT_SECRET =
  process.env.JWT_SECRET && process.env.JWT_SECRET.trim().length >= 32
    ? process.env.JWT_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

const JWT_EXP_SECONDS = Math.max(300, Number(process.env.JWT_EXPIRATION_MINUTES || 480) * 60);
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

app.set('trust proxy', 1);
app.use(cookieParser());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Security headers & Same-Origin / Explicit Allowlist CORS validation
app.use((req: Request, res: Response, next: NextFunction) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

  if (req.path.startsWith('/api/')) {
    const origin = req.headers.origin;
    const hostHeader = (req.headers['x-forwarded-host'] as string) || req.headers.host || '';
    const allowedFromEnv = (process.env.CORS_ALLOWED_ORIGINS || '')
      .split(',')
      .map(s => s.trim())
      .filter(Boolean);

    if (origin) {
      let isAllowed = false;
      try {
        const originUrl = new URL(origin);
        if (hostHeader && originUrl.host === hostHeader) {
          isAllowed = true;
        } else if (allowedFromEnv.includes(origin)) {
          isAllowed = true;
        }
      } catch {
        isAllowed = false;
      }

      if (isAllowed) {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Vary', 'Origin');
        res.setHeader('Access-Control-Allow-Credentials', 'true');
        res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
      } else if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
        return res.status(403).json({ error: 'Origin permintaan tidak diizinkan.' });
      }
    }

    if (req.method === 'OPTIONS') {
      return res.sendStatus(204);
    }
  }

  next();
});

// Ensure storage directories exist
const DATA_DIR = path.join(__dirname, 'storage');
const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
const DATA_FILE = path.join(DATA_DIR, 'simas_store.json');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

// ----------------------------------------------------
// Password Hashing (scrypt + random salt) & HMAC-SHA256 JWT
// ----------------------------------------------------
function hashPassword(plain: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(plain, salt, 64).toString('hex');
  return `scrypt$${salt}$${hash}`;
}

function verifyPassword(plain: string, stored: string): boolean {
  if (!plain || !stored || !stored.startsWith('scrypt$')) return false;
  const parts = stored.split('$');
  if (parts.length !== 3) return false;
  const [, salt, storedHex] = parts;
  try {
    const derived = crypto.scryptSync(plain, salt, 64);
    const storedBuf = Buffer.from(storedHex, 'hex');
    if (derived.length !== storedBuf.length) return false;
    return crypto.timingSafeEqual(derived, storedBuf);
  } catch {
    return false;
  }
}

function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function base64UrlDecode(input: string): string {
  const padLen = (4 - (input.length % 4)) % 4;
  const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat(padLen);
  return Buffer.from(padded, 'base64').toString('utf-8');
}

interface JwtPayload {
  sub: string;
  role: 'admin' | 'principal' | 'staff';
  jti: string;
  iat: number;
  exp: number;
}

const revokedTokenIds = new Set<string>();

function signJwt(user: { id: string; role: 'admin' | 'principal' | 'staff' }): string {
  const now = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payloadObj: JwtPayload = {
    sub: user.id,
    role: user.role,
    jti: crypto.randomUUID(),
    iat: now,
    exp: now + JWT_EXP_SECONDS
  };
  const payload = base64UrlEncode(JSON.stringify(payloadObj));
  const signature = base64UrlEncode(
    crypto.createHmac('sha256', JWT_SECRET).update(`${header}.${payload}`).digest()
  );
  return `${header}.${payload}.${signature}`;
}

function verifyJwt(token: string): JwtPayload | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, payload, signature] = parts;
  const expectedSig = base64UrlEncode(
    crypto.createHmac('sha256', JWT_SECRET).update(`${header}.${payload}`).digest()
  );
  try {
    const sigBuf = Buffer.from(signature);
    const expBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }
    const decoded = JSON.parse(base64UrlDecode(payload)) as JwtPayload;
    const now = Math.floor(Date.now() / 1000);
    if (!decoded.sub || !decoded.exp || decoded.exp <= now) {
      return null;
    }
    if (decoded.jti && revokedTokenIds.has(decoded.jti)) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

// ----------------------------------------------------
// Login Rate Limiting & Temporary Account Lockout
// ----------------------------------------------------
interface AttemptRecord {
  count: number;
  firstAttemptAt: number;
  lockedUntil: number;
}

const loginAttempts = new Map<string, AttemptRecord>();
const MAX_LOGIN_ATTEMPTS = 5;
const ATTEMPT_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const LOCKOUT_DURATION_MS = 5 * 60 * 1000; // 5 minutes

function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.length > 0) {
    return fwd.split(',')[0].trim();
  }
  return req.ip || 'unknown';
}

function checkLoginRateLimit(ip: string, username: string): string | null {
  const now = Date.now();
  const keys = [`ip:${ip}`, `acct:${ip}:${username.toLowerCase()}`];
  for (const key of keys) {
    const rec = loginAttempts.get(key);
    if (!rec) continue;
    if (rec.lockedUntil > now) {
      const waitSec = Math.ceil((rec.lockedUntil - now) / 1000);
      const waitMin = Math.ceil(waitSec / 60);
      return waitSec > 60
        ? `Terlalu banyak percobaan masuk gagal. Akun dikunci sementara selama ${waitMin} menit.`
        : `Terlalu banyak percobaan masuk gagal. Silakan coba lagi dalam ${waitSec} detik.`;
    }
    if (now - rec.firstAttemptAt > ATTEMPT_WINDOW_MS) {
      loginAttempts.delete(key);
    }
  }
  return null;
}

function recordFailedLogin(ip: string, username: string) {
  const now = Date.now();
  const keys = [`ip:${ip}`, `acct:${ip}:${username.toLowerCase()}`];
  for (const key of keys) {
    const rec = loginAttempts.get(key);
    if (!rec || now - rec.firstAttemptAt > ATTEMPT_WINDOW_MS) {
      loginAttempts.set(key, { count: 1, firstAttemptAt: now, lockedUntil: 0 });
    } else {
      rec.count += 1;
      if (rec.count >= MAX_LOGIN_ATTEMPTS) {
        rec.lockedUntil = now + LOCKOUT_DURATION_MS;
      }
      loginAttempts.set(key, rec);
    }
  }
}

function clearLoginAttempts(ip: string, username: string) {
  loginAttempts.delete(`ip:${ip}`);
  loginAttempts.delete(`acct:${ip}:${username.toLowerCase()}`);
}

// ----------------------------------------------------
// Initial Seed Data (SMKN 46 Jakarta)
// ----------------------------------------------------
const defaultDevSeedPassword = process.env.SEED_DEFAULT_PASSWORD || 'password123';

function buildInitialData() {
  return {
    schoolSettings: {
      id: 'a0000000-0000-0000-0000-000000000001',
      school_name: 'SEKOLAH MENENGAH KEJURUAN NEGERI 46 JAKARTA',
      governing_body: 'PEMERINTAH PROVINSI DAERAH KHUSUS IBUKOTA JAKARTA',
      department: 'DINAS PENDIDIKAN',
      npsn: '20103785',
      address: 'Jl. B7. Cipinang Pulo, Cipinang Besar Utara, Jatinegara, Jakarta Timur',
      village: 'Cipinang Besar Utara',
      district: 'Jatinegara',
      city: 'Jakarta Timur',
      province: 'DKI Jakarta',
      postal_code: '13410',
      phone: '(021) 8195127',
      email: 'smkn46jakarta@gmail.com',
      website: 'http://smkn46jakarta.sch.id',
      principal_name: 'Osda Ida Perida Manurung',
      principal_nip: '197103092008012016',
      logo_url: '/assets/images/logo_jayaRaya.png',
      letterhead_header:
        'PEMERINTAH PROVINSI DAERAH KHUSUS IBUKOTA JAKARTA\nDINAS PENDIDIKAN\nSEKOLAH MENENGAH KEJURUAN NEGERI 46 JAKARTA',
      letterhead_footer: 'Disiplin, Terampil, Mandiri, Berakhlak Mulia',
      number_format_incoming: '{seq}/AGD/{month_rom}/{year}',
      number_format_outgoing: '{seq}/SMKN46/{dept}/{month_rom}/{year}',
      timezone: 'Asia/Jakarta (WIB)',
      retention_period_years: 5
    },
    users: [
      {
        id: 'u-admin-01',
        username: 'admin_tu',
        email: 'tatausaha@smkn46jakarta.sch.id',
        password: hashPassword(defaultDevSeedPassword),
        full_name: 'Ahmad Fauzi, S.Kom',
        nip: '19820412 200801 1 009',
        role: 'admin',
        department: 'Tata Usaha / Administrasi',
        phone: '081234567890',
        is_active: true,
        created_at: '2025-01-10T08:00:00Z'
      },
      {
        id: 'u-principal-01',
        username: 'kepala_sekolah',
        email: 'kepsek@smkn46jakarta.sch.id',
        password: hashPassword(defaultDevSeedPassword),
        full_name: 'Osda Ida Perida Manurung',
        nip: '197103092008012016',
        role: 'principal',
        department: 'Kepala SMKN 46 Jakarta',
        phone: '081198765432',
        is_active: true,
        created_at: '2025-01-10T08:00:00Z'
      },
      {
        id: 'u-staff-01',
        username: 'guru_staf',
        email: 'siti.nurhaliza@smkn46jakarta.sch.id',
        password: hashPassword(defaultDevSeedPassword),
        full_name: 'Siti Nurhaliza, S.Pd.',
        nip: '19901015 201502 2 003',
        role: 'staff',
        department: 'Guru Bahasa Indonesia / Pembina OSIS',
        phone: '085712345678',
        is_active: true,
        created_at: '2025-01-12T08:00:00Z'
      },
      {
        id: 'u-staff-02',
        username: 'waka_kurikulum',
        email: 'budi.santoso@smkn46jakarta.sch.id',
        password: hashPassword(defaultDevSeedPassword),
        full_name: 'Budi Santoso, M.Si.',
        nip: '19750311 200003 1 005',
        role: 'staff',
        department: 'Wakil Kepala Sekolah Bidang Kurikulum',
        phone: '081345678912',
        is_active: true,
        created_at: '2025-01-12T08:00:00Z'
      },
      {
        id: 'u-staff-03',
        username: 'waka_kesiswaan',
        email: 'dewi.sartika@smkn46jakarta.sch.id',
        password: hashPassword(defaultDevSeedPassword),
        full_name: 'Dewi Sartika, S.Pd.',
        nip: '19850720 200902 2 007',
        role: 'staff',
        department: 'Wakil Kepala Sekolah Bidang Kesiswaan',
        phone: '081298761234',
        is_active: true,
        created_at: '2025-01-12T08:00:00Z'
      }
    ],
    letterTypes: [
      { id: 'lt-1', code: 'UND', name: 'Surat Undangan', description: 'Undangan rapat kedinasan, rapat wali murid, dan pertemuan komite' },
      { id: 'lt-2', code: 'STG', name: 'Surat Tugas', description: 'Surat penugasan diklat, workshop, dan lomba kesiswaan' },
      { id: 'lt-3', code: 'PBT', name: 'Surat Pemberitahuan', description: 'Pemberitahuan kegiatan sekolah, libur semester, dan agenda ujian' },
      { id: 'lt-4', code: 'PMH', name: 'Surat Permohonan', description: 'Permohonan bantuan, peminjaman tempat, dan audiensi' },
      { id: 'lt-5', code: 'SKT', name: 'Surat Keterangan', description: 'Keterangan siswa aktif, rekomendasi beasiswa, dan kelakuan baik' },
      { id: 'lt-6', code: 'RKM', name: 'Surat Rekomendasi', description: 'Rekomendasi SNBP PTN, beasiswa perguruan tinggi' },
      { id: 'lt-7', code: 'SK', name: 'Surat Keputusan (SK)', description: 'SK pembagian jam mengajar, panitia ujian, pembina ekstrakurikuler' },
      { id: 'lt-8', code: 'EDR', name: 'Surat Edaran', description: 'Edaran tata tertib, pemakaian seragam, dan protokol sekolah' },
      { id: 'lt-9', code: 'PNG', name: 'Surat Pengantar', description: 'Pengantar berkas sertifikasi guru dan laporan pertanggungjawaban' }
    ],
    incomingLetters: [
      {
        id: 'inc-001',
        agenda_number: 'AGD/2025/0042',
        letter_number: '421.3/892/Disdik/X/2025',
        letter_date: '2025-10-05',
        received_date: '2025-10-07',
        sender_name: 'Dinas Pendidikan Provinsi DKI Jakarta',
        sender_organization: 'Bidang Pembinaan SMK',
        sender_address: 'Jl. Gatot Subroto Kav. 40-41, Jakarta Selatan',
        subject: 'Undangan Rapat Koordinasi Evaluasi Kurikulum Merdeka Tahun 2025',
        letter_type_id: 'lt-1',
        urgency: 'penting',
        summary: 'Permintaan kehadiran Kepala Sekolah dan Waka Kurikulum dalam rakor evaluasi pelaksanaan Kurikulum Merdeka tingkat provinsi pada hari Senin, 20 Oktober 2025.',
        file_path: '',
        file_name: 'Disdik_Undangan_Rakor_Evaluasi_2025.pdf',
        file_size: 452800,
        mime_type: 'application/pdf',
        recorded_by: 'u-admin-01',
        status: 'didisposisikan',
        internal_notes: 'Berkas fisik tersimpan di Ordner Disdik 2025 Rak 2',
        created_at: '2025-10-07T09:15:00Z'
      },
      {
        id: 'inc-002',
        agenda_number: 'AGD/2025/0043',
        letter_number: '054/B/KEMENKES/X/2025',
        letter_date: '2025-10-08',
        received_date: '2025-10-09',
        sender_name: 'Puskesmas Kecamatan Jatinegara',
        sender_organization: 'Unit Pelayanan Kesehatan Sekolah (UKS)',
        sender_address: 'Jl. Matraman Raya, Jatinegara, Jakarta Timur',
        subject: 'Pemberitahuan Pelaksanaan Skrining Kesehatan dan Imunisasi Siswa Kelas X',
        letter_type_id: 'lt-3',
        urgency: 'segera',
        summary: 'Puskesmas akan menyelenggarakan skrining anemia, pemeriksaan kesehatan mata, dan gigi berkala pada tanggal 24-25 Oktober 2025 untuk seluruh peserta didik kelas X.',
        file_path: '',
        file_name: 'Puskesmas_Pemberitahuan_Skrining_2025.pdf',
        file_size: 320140,
        mime_type: 'application/pdf',
        recorded_by: 'u-admin-01',
        status: 'sedang_ditindaklanjuti',
        internal_notes: 'Perlu koordinasi dengan Pembina UKS dan Waka Kesiswaan',
        created_at: '2025-10-09T10:30:00Z'
      },
      {
        id: 'inc-003',
        agenda_number: 'AGD/2025/0044',
        letter_number: '112/KOMITE-SMKN46/X/2025',
        letter_date: '2025-10-10',
        received_date: '2025-10-11',
        sender_name: 'Pengurus Komite Sekolah SMKN 46 Jakarta',
        sender_organization: 'Komite Sekolah',
        sender_address: 'Gedung SMKN 46 Jakarta',
        subject: 'Permohonan Penggunaan Aula Sekolah untuk Musyawarah Tahunan Orang Tua Siswa',
        letter_type_id: 'lt-4',
        urgency: 'biasa',
        summary: 'Pengurus komite memohon izin penggunaan aula utama dan sound system pada hari Sabtu, 1 November 2025 pukul 08.00-12.00 WIB.',
        file_path: '',
        file_name: 'Komite_Izin_Aula_2025.pdf',
        file_size: 215000,
        mime_type: 'application/pdf',
        recorded_by: 'u-admin-01',
        status: 'menunggu_disposisi',
        internal_notes: 'Periksa jadwal pemakaian aula dengan sarpras',
        created_at: '2025-10-11T13:45:00Z'
      },
      {
        id: 'inc-004',
        agenda_number: 'AGD/2025/0045',
        letter_number: '788/UNJ-FT/IX/2025',
        letter_date: '2025-09-28',
        received_date: '2025-10-01',
        sender_name: 'Fakultas Teknik Universitas Negeri Jakarta',
        sender_organization: 'Dekanat FT UNJ',
        sender_address: 'Rawamangun, Jakarta Timur',
        subject: 'Permohonan Penempatan Mahasiswa Praktik Keterampilan Mengajar (PKM)',
        letter_type_id: 'lt-4',
        urgency: 'biasa',
        summary: 'Pengajuan penempatan 4 mahasiswa program studi Pendidikan Teknik Informatika untuk melaksanakan PKM semester ganjil.',
        file_path: '',
        file_name: 'UNJ_Permohonan_PKM_2025.pdf',
        file_size: 512000,
        mime_type: 'application/pdf',
        recorded_by: 'u-admin-01',
        status: 'selesai',
        internal_notes: 'Sudah disetujui dan guru pamong telah ditunjuk (Pak Ahmad)',
        created_at: '2025-10-01T08:20:00Z'
      }
    ],
    dispositions: [
      {
        id: 'disp-001',
        incoming_letter_id: 'inc-001',
        sender_id: 'u-principal-01',
        instruction: 'Harap hadir bersama saya mendampingi Rakor Disdik. Siapkan matriks laporan evaluasi Kurikulum Merdeka semester genap kemarin.',
        priority: 'penting',
        deadline: '2025-10-18',
        status: 'dalam_proses',
        completion_notes: '',
        completed_at: null,
        created_at: '2025-10-08T08:30:00Z',
        recipients: [
          {
            id: 'dr-001',
            disposition_id: 'disp-001',
            recipient_id: 'u-staff-02',
            recipient_role: 'Wakil Kepala Sekolah Bidang Kurikulum',
            status: 'sedang_dikerjakan',
            read_at: '2025-10-08T09:10:00Z',
            completed_at: null
          }
        ],
        updates: [
          {
            id: 'du-001',
            user_id: 'u-staff-02',
            note: 'Matriks laporan evaluasi telah rampung 80%, sedang sinkronisasi dengan para koordinator mata pelajaran.',
            attachment_path: '',
            created_at: '2025-10-10T14:20:00Z'
          }
        ]
      },
      {
        id: 'disp-002',
        incoming_letter_id: 'inc-002',
        sender_id: 'u-principal-01',
        instruction: 'Tindak lanjuti segera. Koordinasikan jadwal giliran per kelas dengan wali kelas dan siapkan ruang UKS agar pelayanan tertib.',
        priority: 'segera',
        deadline: '2025-10-20',
        status: 'dalam_proses',
        completion_notes: '',
        completed_at: null,
        created_at: '2025-10-09T14:00:00Z',
        recipients: [
          {
            id: 'dr-002',
            disposition_id: 'disp-002',
            recipient_id: 'u-staff-03',
            recipient_role: 'Wakil Kepala Sekolah Bidang Kesiswaan',
            status: 'sedang_dikerjakan',
            read_at: '2025-10-09T15:00:00Z',
            completed_at: null
          },
          {
            id: 'dr-003',
            disposition_id: 'disp-002',
            recipient_id: 'u-staff-01',
            recipient_role: 'Pembina OSIS / UKS',
            status: 'sedang_dikerjakan',
            read_at: '2025-10-10T08:15:00Z',
            completed_at: null
          }
        ],
        updates: [
          {
            id: 'du-002',
            user_id: 'u-staff-03',
            note: 'Jadwal giliran sesi per kelas telah disusun dan dibagikan kepada seluruh wali kelas X-1 sampai X-8.',
            attachment_path: '',
            created_at: '2025-10-11T11:00:00Z'
          }
        ]
      }
    ],
    outgoingLetters: [
      {
        id: 'out-kjp-001',
        reference_number: '1347 /PK.01.04',
        draft_number: 'DRAFT-2026-1347',
        creation_date: '2026-07-27',
        issued_date: '2026-07-27',
        letter_type_id: 'lt-1',
        subject: 'Undangan',
        urgency: 'Penting',
        enclosure: '1 (Satu) Lembar',
        signatory_title: 'Kepala SMK Negeri 46 Jakarta',
        recipient_name: 'Orang Tua/Wali Murid',
        recipient_organization: 'SMK Negeri 46 Jakarta',
        recipient_address: 'Jakarta',
        content:
          'Sehubungan dengan Program Kerja Sekolah Menengah Kejuruan (SMK) Negeri 46 Jakarta Tahun Pelajaran 2026/2027, dengan ini kami mengundang Bapak/Ibu untuk hadir pada:\n\nhari/tanggal : Rabu, 29 Juli 2026\nwaktu        : (Jadwal Terlampir)\ntempat       : SMK Negeri 46 Jakarta\n               Jl. B7. Cipinang Pulo, Cipinang Besar Utara, Jatinegara,\n               Jakarta Timur\nagenda       : 1. Rapat Pertemuan Orang Tua/Wali Murid Kegiatan\n                  Program Sekolah\n               2. Verifikasi Penilaian Kelayakan Calon Penerima\n                  Kartu Jakarta Pintar (KJP)\n\nDemikian undangan ini kami sampaikan, atas perhatian dan kehadiran Bapak/Ibu kami ucapkan terima kasih.',
        creator_id: 'u-staff-01',
        reviewer_id: 'u-admin-01',
        approver_id: 'u-principal-01',
        status: 'diterbitkan',
        revision_notes: '',
        rejection_notes: '',
        file_path: '/public/assets/aistudio/Undangan_Ortu_Program_Sekolah_dan_Verifikasi_kjp_929966d7.pdf',
        file_name: 'Undangan_Ortu_Program_Sekolah_dan_Verifikasi_kjp.pdf',
        has_attachment_page: true,
        attachment_title: 'Jadwal Undangan',
        tembusan: [
          'Kepala Suku Dinas Pendidikan Wilayah 1 Kota Administrasi Jakarta Timur',
          'Plt. Kepala Satuan Pelaksana Pendidikan Kecamatan Jatinegara'
        ],
        attachment_schedule: [
          { no: 1, kegiatan: 'Kegiatan Program Sekolah', kelas: '1. Kelas X', waktu: '07.00 s.d. 09.00 WIB' },
          { no: 1, kegiatan: 'Kegiatan Program Sekolah', kelas: '2. Kelas XII', waktu: '09.30 s.d. 11.30 WIB' },
          { no: 1, kegiatan: 'Kegiatan Program Sekolah', kelas: '3. Kelas XI', waktu: '13.30 s.d. 15.00 WIB' },
          { no: 2, kegiatan: 'Wawancara Verifikasi KJP', kelas: '1. Kelas X', waktu: '09.00 s.d. 10.30 WIB' },
          { no: 2, kegiatan: 'Wawancara Verifikasi KJP', kelas: '2. Kelas XII', waktu: '11.30 s.d. 12.30 WIB' },
          { no: 2, kegiatan: 'Wawancara Verifikasi KJP', kelas: '3. Kelas XI', waktu: '12.30 s.d. 13.30 WIB' }
        ],
        is_template_generated: true,
        template_id: 'tmpl-und-kjp',
        created_at: '2026-07-27T08:00:00Z'
      },
      {
        id: 'out-001',
        reference_number: '085/SMKN46/TU/X/2025',
        draft_number: 'DRAFT-2025-0012',
        creation_date: '2025-10-02',
        issued_date: '2025-10-04',
        letter_type_id: 'lt-2',
        subject: 'Surat Tugas Pendampingan Lomba Kompetensi Siswa (LKS) Tingkat Provinsi',
        recipient_name: 'Siti Nurhaliza, S.Pd. & Tim Pembimbing LKS',
        recipient_organization: 'Internal SMKN 46 Jakarta',
        recipient_address: 'SMKN 46 Jakarta, Jakarta Timur',
        content:
          'Kepala SMK Negeri 46 Jakarta menugaskan nama-nama guru terlampir untuk mendampingi dan membimbing peserta didik dalam seleksi LKS Tingkat Provinsi yang diselenggarakan pada tanggal 14-16 Oktober 2025 bertempat di Pusat Pelatihan Vokasi Jakarta.',
        creator_id: 'u-staff-01',
        reviewer_id: 'u-admin-01',
        approver_id: 'u-principal-01',
        status: 'diterbitkan',
        revision_notes: '',
        rejection_notes: '',
        file_path: '',
        file_name: 'Surat_Tugas_LKS_085.pdf',
        is_template_generated: true,
        template_id: 'tmpl-stg',
        created_at: '2025-10-02T10:00:00Z'
      },
      {
        id: 'out-002',
        reference_number: null,
        draft_number: 'DRAFT-2025-0015',
        creation_date: '2025-10-10',
        issued_date: null,
        letter_type_id: 'lt-1',
        subject: 'Undangan Rapat Pleno Dewan Pendidik Penetapan Rencana Asesmen Sumatif Akhir Semester',
        recipient_name: 'Seluruh Dewan Guru & Staf Tata Usaha',
        recipient_organization: 'SMKN 46 Jakarta',
        recipient_address: 'Ruang Guru Lantai 2',
        content:
          'Mengharap kehadiran Bapak/Ibu Dewan Pendidik dan Staf Tata Usaha dalam Rapat Pleno Persiapan Asesmen Sumatif Akhir Semester Ganjil TA 2025/2026 yang akan dilaksanakan pada hari Rabu, 22 Oktober 2025 pukul 13.30 WIB di Ruang Multimedia.',
        creator_id: 'u-staff-02',
        reviewer_id: 'u-admin-01',
        approver_id: null,
        status: 'menunggu_persetujuan',
        revision_notes: '',
        rejection_notes: '',
        file_path: '',
        file_name: '',
        is_template_generated: true,
        template_id: 'tmpl-und',
        created_at: '2025-10-10T09:30:00Z'
      },
      {
        id: 'out-003',
        reference_number: null,
        draft_number: 'DRAFT-2025-0016',
        creation_date: '2025-10-11',
        issued_date: null,
        letter_type_id: 'lt-4',
        subject: 'Permohonan Kunjungan Industri dan Praktik Kerja Siswa ke Pusat Riset BRIN',
        recipient_name: 'Kepala Pusat Riset & Teknologi Industri',
        recipient_organization: 'Badan Riset dan Inovasi Nasional (BRIN)',
        recipient_address: 'Kawasan Sains dan Teknologi B.J. Habibie, Serpong, Tangerang Selatan',
        content:
          'Dalam rangka pengayaan kompetensi kejuruan Kelas XII, kami mengajukan permohonan izin kunjungan studi lapangan bagi 60 siswa dan 4 guru pendamping pada tanggal 5 November 2025.',
        creator_id: 'u-staff-01',
        reviewer_id: null,
        approver_id: null,
        status: 'diajukan',
        revision_notes: '',
        rejection_notes: '',
        file_path: '',
        file_name: '',
        is_template_generated: false,
        template_id: null,
        created_at: '2025-10-11T14:00:00Z'
      },
      {
        id: 'out-004',
        reference_number: null,
        draft_number: 'DRAFT-2025-0017',
        creation_date: '2025-10-12',
        issued_date: null,
        letter_type_id: 'lt-5',
        subject: 'Surat Keterangan Siswa Aktif dan Berkelakuan Baik a.n. Muhammad Rian Firdaus',
        recipient_name: 'Panitia Seleksi Beasiswa Indonesia Maju (BIM)',
        recipient_organization: 'Pusat Prestasi Nasional Kemendikbudristek',
        recipient_address: 'Kompleks Kemendikbudristek Gedung C, Senayan, Jakarta',
        content:
          'Menerangkan bahwa peserta didik Muhammad Rian Firdaus, NISN: 0071238941, adalah benar siswa aktif kelas XII SMKN 46 Jakarta dengan catatan prestasi akademik dan kepribadian yang sangat baik.',
        creator_id: 'u-staff-01',
        reviewer_id: 'u-admin-01',
        approver_id: 'u-principal-01',
        status: 'disetujui',
        revision_notes: '',
        rejection_notes: '',
        file_path: '',
        file_name: '',
        is_template_generated: true,
        template_id: 'tmpl-skt',
        created_at: '2025-10-12T11:20:00Z'
      }
    ],
    letterTemplates: [
      {
        id: 'tmpl-und-kjp',
        code: 'TMPL-UND-KJP',
        name: 'Surat Undangan Rapat Orang Tua & Verifikasi KJP (SMKN 46 Jakarta)',
        category: 'Surat Undangan',
        body_template: `Sehubungan dengan Program Kerja Sekolah Menengah Kejuruan (SMK) Negeri 46 Jakarta Tahun Pelajaran 2026/2027, dengan ini kami mengundang Bapak/Ibu untuk hadir pada:\n\nhari/tanggal : {{hari_tanggal}}\nwaktu        : (Jadwal Terlampir)\ntempat       : SMK Negeri 46 Jakarta\n               Jl. B7. Cipinang Pulo, Cipinang Besar Utara, Jatinegara,\n               Jakarta Timur\nagenda       : 1. Rapat Pertemuan Orang Tua/Wali Murid Kegiatan\n                  Program Sekolah\n               2. Verifikasi Penilaian Kelayakan Calon Penerima\n                  Kartu Jakarta Pintar (KJP)\n\nDemikian undangan ini kami sampaikan, atas perhatian dan kehadiran Bapak/Ibu kami ucapkan terima kasih.`,
        default_variables: {
          hari_tanggal: 'Rabu, 29 Juli 2026'
        },
        is_active: true
      },
      {
        id: 'tmpl-und',
        code: 'TMPL-UND-01',
        name: 'Format Standar Undangan Kedinasan & Rapat',
        category: 'Surat Undangan',
        body_template: `Dengan hormat,\n\nSehubungan dengan pelaksanaan agenda {{agenda_kegiatan}} di lingkungan {{nama_sekolah}}, bersama ini kami mengharap kehadiran Bapak/Ibu pada:\n\nHari / Tanggal : {{hari_tanggal}}\nWaktu          : {{waktu_kegiatan}} WIB s.d. Selesai\nTempat         : {{tempat_kegiatan}}\nAcara          : {{acara_kegiatan}}\n\nMengingat pentingnya agenda tersebut, kami mohon Bapak/Ibu hadir tepat pada waktunya. Atas perhatian dan kerja samanya, kami ucapkan terima kasih.`,
        default_variables: {
          agenda_kegiatan: 'Rapat Kerja Dewan Guru dan Komite',
          nama_sekolah: 'SMKN 46 Jakarta',
          hari_tanggal: 'Senin, 27 Oktober 2025',
          waktu_kegiatan: '08.30',
          tempat_kegiatan: 'Aula Utama SMKN 46 Jakarta',
          acara_kegiatan: 'Pembahasan Program Unggulan dan Anggaran Semester Genap'
        },
        is_active: true
      },
      {
        id: 'tmpl-stg',
        code: 'TMPL-STG-01',
        name: 'Format Surat Penugasan Guru & Kependidikan',
        category: 'Surat Tugas',
        body_template: `Kepala SMK Negeri 46 Jakarta dengan ini menugaskan kepada:\n\nNama        : {{nama_petugas}}\nNIP         : {{nip_petugas}}\nJabatan     : {{jabatan_petugas}}\n\nUntuk melaksanakan tugas sebagai {{uraian_tugas}} yang diselenggarakan pada:\n\nHari/Tanggal : {{jadwal_tugas}}\nTempat       : {{lokasi_tugas}}\n\nDemikian surat tugas ini diberikan agar dilaksanakan dengan penuh tanggung jawab dan menyampaikan laporan tertulis setelah pelaksanaan tugas selesai.`,
        default_variables: {
          nama_petugas: 'Siti Nurhaliza, S.Pd.',
          nip_petugas: '19901015 201502 2 003',
          jabatan_petugas: 'Guru Bahasa Indonesia / Pembina OSIS',
          uraian_tugas: 'Pendamping Peserta Lomba Festival Literasi Siswa Nasional',
          jadwal_tugas: 'Kamis-Sabtu, 23-25 Oktober 2025',
          lokasi_tugas: 'Hotel Grand Mercure Kemayoran, Jakarta'
        },
        is_active: true
      },
      {
        id: 'tmpl-skt',
        code: 'TMPL-SKT-01',
        name: 'Format Surat Keterangan Siswa Aktif',
        category: 'Surat Keterangan',
        body_template: `Kepala SMK Negeri 46 Jakarta menerangkan bahwa:\n\nNama Siswa      : {{nama_siswa}}\nNISN / NIS      : {{nisn_siswa}}\nKelas           : {{kelas_siswa}}\nTempat/Tgl Lahir: {{ttl_siswa}}\nNama Orang Tua  : {{orang_tua_siswa}}\n\nAdalah benar peserta didik aktif pada SMK Negeri 46 Jakarta Tahun Ajaran 2025/2026 dan yang bersangkutan memiliki kelakuan baik serta tidak terlibat tindakan indisipliner.\n\nSurat keterangan ini dibuat dengan sebenarnya untuk dipergunakan sebagai persyaratan: {{tujuan_keterangan}}.`,
        default_variables: {
          nama_siswa: 'Muhammad Rian Firdaus',
          nisn_siswa: '0071238941 / 222310084',
          kelas_siswa: 'XII AKL 1',
          ttl_siswa: 'Jakarta, 14 Mei 2008',
          orang_tua_siswa: 'Hendrawan Firdaus',
          tujuan_keterangan: 'Pendaftaran Seleksi Beasiswa Indonesia Maju'
        },
        is_active: true
      }
    ],
    notifications: [
      {
        id: 'notif-1',
        user_id: 'u-principal-01',
        title: 'Surat Keluar Menunggu Persetujuan',
        message: 'Draft surat nomor DRAFT-2025-0015 (Undangan Rapat Pleno) menunggu peninjauan dan persetujuan Kepala Sekolah.',
        type: 'approval_needed',
        reference_id: 'out-002',
        reference_type: 'outgoing_letter',
        is_read: false,
        created_at: '2025-10-10T10:00:00Z'
      },
      {
        id: 'notif-2',
        user_id: 'u-staff-01',
        title: 'Disposisi Baru Diterima',
        message: 'Kepala Sekolah memberikan instruksi disposisi terkait Surat Skrining Kesehatan dari Puskesmas Jatinegara.',
        type: 'disposition_new',
        reference_id: 'disp-002',
        reference_type: 'disposition',
        is_read: false,
        created_at: '2025-10-09T14:05:00Z'
      },
      {
        id: 'notif-3',
        user_id: 'u-staff-01',
        title: 'Surat Keluar Disetujui',
        message: 'Surat Keterangan Siswa Aktif a.n. Muhammad Rian Firdaus telah disetujui Kepala Sekolah dan menunggu penerbitan nomor resmi TU.',
        type: 'approved',
        reference_id: 'out-004',
        reference_type: 'outgoing_letter',
        is_read: true,
        created_at: '2025-10-12T12:00:00Z'
      }
    ],
    sequenceCounters: {
      incoming: 45,
      outgoing: 85,
      draft: 17
    },
    activityLogs: [
      {
        id: 'act-1',
        user_name: 'Ahmad Fauzi, S.Kom',
        action: 'LOGIN',
        description: 'Masuk ke sistem SIMAS melalui browser desktop',
        timestamp: '2025-10-13T07:45:00Z'
      },
      {
        id: 'act-2',
        user_name: 'Osda Ida Perida Manurung',
        action: 'APPROVE_LETTER',
        description: 'Menyetujui draft surat DRAFT-2025-0017 (Surat Keterangan Siswa Aktif)',
        timestamp: '2025-10-12T11:45:00Z'
      },
      {
        id: 'act-3',
        user_name: 'Osda Ida Perida Manurung',
        action: 'CREATE_DISPOSITION',
        description: 'Memberikan instruksi disposisi pada surat masuk AGD/2025/0043 (Puskesmas)',
        timestamp: '2025-10-09T14:00:00Z'
      },
      {
        id: 'act-4',
        user_name: 'Ahmad Fauzi, S.Kom',
        action: 'CREATE_INCOMING',
        description: 'Mencatat surat masuk baru No Agenda AGD/2025/0044 dari Komite Sekolah',
        timestamp: '2025-10-11T13:45:00Z'
      }
    ]
  };
}

function migrateAndSanitizeStore(data: any) {
  let changed = false;

  // Hash any plaintext passwords stored on disk
  if (Array.isArray(data.users)) {
    data.users.forEach((u: any) => {
      if (u.password && !String(u.password).startsWith('scrypt$')) {
        u.password = hashPassword(String(u.password));
        changed = true;
      }
    });
  }

  // Migrate legacy SMAN1/Harapan Bangsa strings to SMKN 46 Jakarta
  const jsonStr = JSON.stringify(data);
  if (
    jsonStr.includes('Harapan Bangsa') ||
    jsonStr.includes('SMAN1') ||
    jsonStr.includes('Bambang Sudiro')
  ) {
    const cleaned = jsonStr
      .replaceAll('SMA NEGERI 1 HARAPAN BANGSA', 'SEKOLAH MENENGAH KEJURUAN NEGERI 46 JAKARTA')
      .replaceAll('SMA Negeri 1 Harapan Bangsa', 'SMK Negeri 46 Jakarta')
      .replaceAll('SMAN 1 Harapan Bangsa', 'SMKN 46 Jakarta')
      .replaceAll('SMAN1', 'SMKN46')
      .replaceAll('Drs. H. Bambang Sudiro, M.Pd.', 'Osda Ida Perida Manurung')
      .replaceAll('Puskesmas Kecamatan Ciracas', 'Puskesmas Kecamatan Jatinegara');
    const parsed = JSON.parse(cleaned);
    Object.assign(data, parsed);
    changed = true;
  }

  if (changed) {
    saveData(data);
  }
  return data;
}

function loadData() {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const content = fs.readFileSync(DATA_FILE, 'utf-8');
      const parsed = JSON.parse(content);
      return migrateAndSanitizeStore(parsed);
    }
  } catch (e) {
    console.error('Error loading data store, using initial seed:', e);
  }
  const initial = buildInitialData();
  saveData(initial);
  return initial;
}

function saveData(data: any) {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf-8');
  } catch (e) {
    console.error('Error saving data store:', e);
  }
}

let store = loadData();

// Roman numeral helper
function toRoman(month: number): string {
  const romans = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
  return romans[month] || 'I';
}

// ----------------------------------------------------
// Auth & RBAC Express Middleware
// ----------------------------------------------------
interface AuthedRequest extends Request {
  authUser?: any;
  authPayload?: JwtPayload;
  authToken?: string;
}

function extractToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  if (req.cookies && typeof req.cookies.simas_session === 'string') {
    return req.cookies.simas_session;
  }
  return null;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const token = extractToken(req);
  if (!token) {
    return res.status(401).json({ error: 'Sesi tidak ditemukan. Silakan masuk terlebih dahulu.' });
  }
  const payload = verifyJwt(token);
  if (!payload) {
    return res.status(401).json({ error: 'Sesi Anda telah kedaluwarsa atau tidak valid. Silakan masuk kembali.' });
  }
  const user = store.users.find((u: any) => u.id === payload.sub && u.is_active);
  if (!user) {
    return res.status(401).json({ error: 'Akun pengguna tidak aktif atau tidak ditemukan.' });
  }
  req.authUser = user;
  req.authPayload = payload;
  req.authToken = token;
  next();
}

function requireRole(...roles: Array<'admin' | 'principal' | 'staff'>) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    if (!req.authUser || !roles.includes(req.authUser.role)) {
      return res.status(403).json({
        error: 'Anda tidak memiliki hak akses untuk melakukan tindakan ini.'
      });
    }
    next();
  };
}

function sanitizeUser(u: any) {
  const { password, ...rest } = u;
  return rest;
}

function setSessionCookie(res: Response, req: Request, token: string) {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  res.cookie('simas_session', token, {
    httpOnly: true,
    sameSite: isHttps ? 'none' : 'lax',
    secure: isHttps || IS_PROD,
    maxAge: JWT_EXP_SECONDS * 1000,
    path: '/'
  });
}

function clearSessionCookie(res: Response, req: Request) {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  res.clearCookie('simas_session', {
    httpOnly: true,
    sameSite: isHttps ? 'none' : 'lax',
    secure: isHttps || IS_PROD,
    path: '/'
  });
}

function deriveSchoolCode(settings: any): string {
  const name = String(settings?.school_name || 'SMK NEGERI 46 JAKARTA').toUpperCase();
  if (name.includes('46')) return 'SMKN46';
  const words = name
    .replace(/[^A-Z0-9\s]/g, '')
    .split(/\s+/)
    .filter(Boolean);
  const code = words.map(w => (/^\d+$/.test(w) ? w : w[0])).join('');
  return code.slice(0, 10) || 'SEKOLAH';
}

// ----------------------------------------------------
// REST API ROUTES (/api/v1/*)
// ----------------------------------------------------

// Health check
app.get('/api/v1/health', (_req, res) => {
  res.json({ status: 'ok', service: 'simas-api' });
});

// 1. Auth routes
app.post('/api/v1/auth/login', (req, res) => {
  const username = String(req.body?.username || '').trim();
  const password = String(req.body?.password || '');

  if (!username || !password) {
    return res.status(400).json({ error: 'Username dan kata sandi wajib diisi.' });
  }

  const clientIp = getClientIp(req);
  const lockMsg = checkLoginRateLimit(clientIp, username);
  if (lockMsg) {
    return res.status(429).json({ error: lockMsg });
  }

  const user = store.users.find(
    (u: any) =>
      (u.username.toLowerCase() === username.toLowerCase() ||
        u.email.toLowerCase() === username.toLowerCase()) &&
      u.is_active
  );

  if (!user || !verifyPassword(password, user.password)) {
    recordFailedLogin(clientIp, username);
    return res.status(401).json({ error: 'Username atau kata sandi tidak valid.' });
  }

  clearLoginAttempts(clientIp, username);
  const token = signJwt(user);
  setSessionCookie(res, req, token);

  store.activityLogs.unshift({
    id: `act-${Date.now()}`,
    user_name: user.full_name,
    action: 'LOGIN',
    description: `User ${user.username} (${user.role}) berhasil masuk ke sistem`,
    timestamp: new Date().toISOString()
  });
  saveData(store);

  return res.json({
    token,
    user: sanitizeUser(user)
  });
});

app.get('/api/v1/auth/me', requireAuth, (req: AuthedRequest, res: Response) => {
  return res.json({ user: sanitizeUser(req.authUser) });
});

app.post('/api/v1/auth/logout', (req: AuthedRequest, res: Response) => {
  const token = extractToken(req);
  if (token) {
    const payload = verifyJwt(token);
    if (payload?.jti) {
      revokedTokenIds.add(payload.jti);
    }
  }
  clearSessionCookie(res, req);
  return res.json({ message: 'Sesi berhasil diakhiri' });
});

app.post('/api/v1/auth/change-password', requireAuth, (req: AuthedRequest, res: Response) => {
  const { old_password, new_password } = req.body || {};
  if (!old_password || !new_password || String(new_password).length < 6) {
    return res.status(400).json({ error: 'Kata sandi baru minimal 6 karakter.' });
  }
  const user = req.authUser;
  if (!verifyPassword(String(old_password), user.password)) {
    return res.status(400).json({ error: 'Kata sandi lama tidak cocok.' });
  }
  user.password = hashPassword(String(new_password));
  saveData(store);
  return res.json({ message: 'Kata sandi berhasil diperbarui.' });
});

// 2. School Settings
app.get('/api/v1/settings/school', (req: AuthedRequest, res: Response) => {
  const token = extractToken(req);
  const payload = token ? verifyJwt(token) : null;
  if (!payload) {
    // Public safe branding subset for login screen
    const s = store.schoolSettings;
    return res.json({
      id: s.id,
      school_name: s.school_name,
      governing_body: s.governing_body,
      department: s.department,
      city: s.city,
      logo_url: s.logo_url
    });
  }
  return res.json(store.schoolSettings);
});

app.put('/api/v1/settings/school', requireAuth, requireRole('admin'), (req: AuthedRequest, res: Response) => {
  const { id, created_at, ...allowedUpdates } = req.body || {};
  store.schoolSettings = {
    ...store.schoolSettings,
    ...allowedUpdates,
    updated_at: new Date().toISOString()
  };
  store.activityLogs.unshift({
    id: `act-${Date.now()}`,
    user_name: req.authUser.full_name,
    action: 'UPDATE_SETTINGS',
    description: `Memperbarui profil identitas dan format naskah ${store.schoolSettings.school_name}`,
    timestamp: new Date().toISOString()
  });
  saveData(store);
  return res.json(store.schoolSettings);
});

// 3. Letter Types
app.get('/api/v1/letter-types', requireAuth, (_req, res) => {
  return res.json(store.letterTypes);
});

// 4. Users list & management
app.get('/api/v1/users', requireAuth, (req: AuthedRequest, res: Response) => {
  const safeUsers = store.users.map((u: any) => {
    const clean = sanitizeUser(u);
    if (req.authUser.role !== 'admin') {
      // Directory view for staff/principal (hide private phone/username)
      return {
        id: clean.id,
        full_name: clean.full_name,
        role: clean.role,
        department: clean.department,
        is_active: clean.is_active
      };
    }
    return clean;
  });
  return res.json(safeUsers);
});

app.post('/api/v1/users', requireAuth, requireRole('admin'), (req: AuthedRequest, res: Response) => {
  const { username, email, full_name, nip, role, department, phone, password } = req.body || {};
  if (!username || !email || !full_name || !role) {
    return res.status(400).json({ error: 'Username, email, nama lengkap, dan peran wajib diisi.' });
  }
  if (!['admin', 'principal', 'staff'].includes(role)) {
    return res.status(400).json({ error: 'Peran pengguna tidak valid.' });
  }
  const duplicate = store.users.find(
    (u: any) =>
      u.username.toLowerCase() === String(username).toLowerCase() ||
      u.email.toLowerCase() === String(email).toLowerCase()
  );
  if (duplicate) {
    return res.status(409).json({ error: 'Username atau email sudah terdaftar.' });
  }

  const rawPwd = password && String(password).length >= 6 ? String(password) : crypto.randomBytes(12).toString('base64url');
  const newUser = {
    id: `u-${Date.now()}`,
    username: String(username).trim(),
    email: String(email).trim(),
    password: hashPassword(rawPwd),
    full_name: String(full_name).trim(),
    nip: nip ? String(nip).trim() : '',
    role,
    department: department ? String(department).trim() : 'Staf Sekolah',
    phone: phone ? String(phone).trim() : '',
    is_active: true,
    created_at: new Date().toISOString()
  };

  store.users.push(newUser);
  store.activityLogs.unshift({
    id: `act-${Date.now()}`,
    user_name: req.authUser.full_name,
    action: 'CREATE_USER',
    description: `Menambahkan akun pengguna baru ${newUser.full_name} (${newUser.role})`,
    timestamp: new Date().toISOString()
  });
  saveData(store);
  return res.status(201).json(sanitizeUser(newUser));
});

app.patch('/api/v1/users/:id/status', requireAuth, requireRole('admin'), (req: AuthedRequest, res: Response) => {
  const user = store.users.find((u: any) => u.id === req.params.id);
  if (!user) return res.status(404).json({ error: 'User tidak ditemukan' });
  if (user.id === req.authUser.id) {
    return res.status(400).json({ error: 'Anda tidak dapat menonaktifkan akun Anda sendiri.' });
  }
  user.is_active = !user.is_active;
  store.activityLogs.unshift({
    id: `act-${Date.now()}`,
    user_name: req.authUser.full_name,
    action: 'TOGGLE_USER_STATUS',
    description: `${user.is_active ? 'Mengaktifkan' : 'Menonaktifkan'} akun ${user.full_name}`,
    timestamp: new Date().toISOString()
  });
  saveData(store);
  return res.json({ id: user.id, is_active: user.is_active });
});

// 4b. File Uploads (Validated PDF/JPG/PNG, max 5MB, path-confined)
app.post('/api/v1/uploads', requireAuth, (req: AuthedRequest, res: Response) => {
  const { file_name, mime_type, data_base64 } = req.body || {};
  const allowedMimes = ['application/pdf', 'image/jpeg', 'image/png'];

  if (!file_name || !mime_type || !data_base64) {
    return res.status(400).json({ error: 'Berkas, nama berkas, dan tipe MIME wajib disediakan.' });
  }
  if (!allowedMimes.includes(String(mime_type))) {
    return res.status(400).json({ error: 'Format berkas harus PDF, JPG, atau PNG.' });
  }

  const cleanBase64 = String(data_base64).includes(',')
    ? String(data_base64).split(',')[1]
    : String(data_base64);

  const buffer = Buffer.from(cleanBase64, 'base64');
  if (buffer.length === 0 || buffer.length > MAX_UPLOAD_BYTES) {
    return res.status(400).json({ error: 'Ukuran berkas melebihi batas maksimal 5 MB atau kosong.' });
  }

  // Verify magic bytes
  const isPdf = buffer.slice(0, 4).toString('ascii') === '%PDF';
  const isJpg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const isPng =
    buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;

  if (
    (mime_type === 'application/pdf' && !isPdf) ||
    (mime_type === 'image/jpeg' && !isJpg) ||
    (mime_type === 'image/png' && !isPng)
  ) {
    return res.status(400).json({ error: 'Isi berkas tidak cocok dengan format PDF/JPG/PNG yang dipilih.' });
  }

  const extMap: Record<string, string> = {
    'application/pdf': '.pdf',
    'image/jpeg': '.jpg',
    'image/png': '.png'
  };
  const safeBase = path
    .basename(String(file_name), path.extname(String(file_name)))
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 60);
  const storedFileName = `${Date.now()}_${crypto.randomUUID().slice(0, 8)}_${safeBase || 'berkas'}${extMap[mime_type]}`;
  const targetPath = path.resolve(UPLOAD_DIR, storedFileName);

  if (!targetPath.startsWith(path.resolve(UPLOAD_DIR) + path.sep)) {
    return res.status(400).json({ error: 'Nama berkas tidak valid.' });
  }

  fs.writeFileSync(targetPath, buffer);
  return res.status(201).json({
    file_path: `/api/v1/uploads/${storedFileName}`,
    file_name: path.basename(String(file_name)),
    file_size: buffer.length,
    mime_type
  });
});

app.get('/api/v1/uploads/:filename', requireAuth, (req: AuthedRequest, res: Response) => {
  const safeName = path.basename(String(req.params.filename || ''));
  const targetPath = path.resolve(UPLOAD_DIR, safeName);
  if (!targetPath.startsWith(path.resolve(UPLOAD_DIR) + path.sep) || !fs.existsSync(targetPath)) {
    return res.status(404).json({ error: 'Berkas lampiran tidak ditemukan.' });
  }
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
  return res.sendFile(targetPath);
});

// 5. Incoming Letters
app.get('/api/v1/incoming-letters', requireAuth, (req: AuthedRequest, res: Response) => {
  let list = [...store.incomingLetters];
  const q = req.query.q ? String(req.query.q).toLowerCase() : '';
  const status = req.query.status ? String(req.query.status) : '';
  const urgency = req.query.urgency ? String(req.query.urgency) : '';
  const typeId = req.query.letter_type_id ? String(req.query.letter_type_id) : '';
  const dateFrom = req.query.date_from ? String(req.query.date_from) : '';
  const dateTo = req.query.date_to ? String(req.query.date_to) : '';

  if (q) {
    list = list.filter(
      (l: any) =>
        l.subject.toLowerCase().includes(q) ||
        l.letter_number.toLowerCase().includes(q) ||
        l.agenda_number.toLowerCase().includes(q) ||
        l.sender_name.toLowerCase().includes(q)
    );
  }
  if (status && status !== 'all') {
    list = list.filter((l: any) => l.status === status);
  }
  if (urgency && urgency !== 'all') {
    list = list.filter((l: any) => l.urgency === urgency);
  }
  if (typeId && typeId !== 'all') {
    list = list.filter((l: any) => l.letter_type_id === typeId);
  }
  if (dateFrom) {
    list = list.filter((l: any) => (l.received_date || l.letter_date) >= dateFrom);
  }
  if (dateTo) {
    list = list.filter((l: any) => (l.received_date || l.letter_date) <= dateTo);
  }

  const populated = list.map((l: any) => {
    const lType = store.letterTypes.find((t: any) => t.id === l.letter_type_id);
    const letterDisps = store.dispositions.filter((d: any) => d.incoming_letter_id === l.id);
    return { ...l, letter_type: lType, dispositions: letterDisps };
  });

  return res.json(populated);
});

app.get('/api/v1/incoming-letters/:id', requireAuth, (req: AuthedRequest, res: Response) => {
  const letter = store.incomingLetters.find((l: any) => l.id === req.params.id);
  if (!letter) return res.status(404).json({ error: 'Surat masuk tidak ditemukan' });
  const lType = store.letterTypes.find((t: any) => t.id === letter.letter_type_id);
  const letterDisps = store.dispositions.filter((d: any) => d.incoming_letter_id === letter.id);
  return res.json({ ...letter, letter_type: lType, dispositions: letterDisps });
});

app.post('/api/v1/incoming-letters', requireAuth, requireRole('admin'), (req: AuthedRequest, res: Response) => {
  const { letter_number, sender_name, subject } = req.body || {};
  if (!letter_number || !sender_name || !subject) {
    return res.status(400).json({ error: 'Nomor surat, pengirim, dan perihal wajib diisi.' });
  }

  store.sequenceCounters.incoming = (store.sequenceCounters.incoming || 0) + 1;
  const seq = String(store.sequenceCounters.incoming).padStart(4, '0');
  const year = new Date().getFullYear();
  const agendaNumber = `AGD/${year}/${seq}`;

  const newLetter = {
    id: `inc-${Date.now()}`,
    agenda_number: agendaNumber,
    ...req.body,
    recorded_by: req.authUser.id,
    status: req.body.status || 'menunggu_disposisi',
    created_at: new Date().toISOString()
  };

  store.incomingLetters.unshift(newLetter);
  store.activityLogs.unshift({
    id: `act-${Date.now()}`,
    user_name: req.authUser.full_name,
    action: 'CREATE_INCOMING',
    description: `Mencatat surat masuk ${newLetter.agenda_number} dari ${newLetter.sender_name}`,
    timestamp: new Date().toISOString()
  });

  store.notifications.unshift({
    id: `notif-${Date.now()}`,
    user_id: 'u-principal-01',
    title: 'Surat Masuk Baru',
    message: `Surat masuk baru ${agendaNumber} perihal "${newLetter.subject}" siap ditinjau untuk disposisi`,
    type: 'incoming_letter',
    reference_id: newLetter.id,
    reference_type: 'incoming_letter',
    is_read: false,
    created_at: new Date().toISOString()
  });

  saveData(store);
  return res.status(201).json(newLetter);
});

app.put('/api/v1/incoming-letters/:id', requireAuth, requireRole('admin'), (req: AuthedRequest, res: Response) => {
  const index = store.incomingLetters.findIndex((l: any) => l.id === req.params.id);
  if (index === -1) return res.status(404).json({ error: 'Surat masuk tidak ditemukan' });
  const { id, agenda_number, created_at, recorded_by, ...allowedUpdates } = req.body || {};
  store.incomingLetters[index] = {
    ...store.incomingLetters[index],
    ...allowedUpdates,
    updated_at: new Date().toISOString()
  };
  saveData(store);
  return res.json(store.incomingLetters[index]);
});

app.delete('/api/v1/incoming-letters/:id', requireAuth, requireRole('admin'), (req: AuthedRequest, res: Response) => {
  const target = store.incomingLetters.find((l: any) => l.id === req.params.id);
  if (!target) return res.status(404).json({ error: 'Surat masuk tidak ditemukan' });
  store.incomingLetters = store.incomingLetters.filter((l: any) => l.id !== req.params.id);
  store.activityLogs.unshift({
    id: `act-${Date.now()}`,
    user_name: req.authUser.full_name,
    action: 'DELETE_INCOMING',
    description: `Menghapus surat masuk ${target.agenda_number} (${target.subject})`,
    timestamp: new Date().toISOString()
  });
  saveData(store);
  return res.json({ message: 'Surat masuk berhasil dihapus' });
});

// 6. Dispositions
app.get('/api/v1/dispositions', requireAuth, (req: AuthedRequest, res: Response) => {
  let raw = [...store.dispositions];
  if (req.authUser.role === 'staff') {
    raw = raw.filter((d: any) =>
      (d.recipients || []).some((r: any) => r.recipient_id === req.authUser.id)
    );
  }

  const list = raw.map((d: any) => {
    const inc = store.incomingLetters.find((l: any) => l.id === d.incoming_letter_id);
    const sender = store.users.find((u: any) => u.id === d.sender_id);
    const recs = (d.recipients || []).map((r: any) => {
      const u = store.users.find((usr: any) => usr.id === r.recipient_id);
      return { ...r, user: u ? sanitizeUser(u) : undefined };
    });
    const updates = (d.updates || []).map((upd: any) => {
      const u = store.users.find((usr: any) => usr.id === upd.user_id);
      return { ...upd, user: u ? sanitizeUser(u) : undefined };
    });
    return {
      ...d,
      incoming_letter: inc,
      sender: sender ? sanitizeUser(sender) : undefined,
      recipients: recs,
      updates
    };
  });
  return res.json(list);
});

app.post('/api/v1/incoming-letters/:id/dispositions', requireAuth, requireRole('admin', 'principal'), (req: AuthedRequest, res: Response) => {
  const letter = store.incomingLetters.find((l: any) => l.id === req.params.id);
  if (!letter) return res.status(404).json({ error: 'Surat masuk tidak ditemukan' });

  const { instruction, priority, deadline, recipient_ids } = req.body || {};
  if (!instruction || !Array.isArray(recipient_ids) || recipient_ids.length === 0) {
    return res.status(400).json({ error: 'Instruksi dan minimal 1 penerima disposisi wajib diisi.' });
  }

  const dispId = `disp-${Date.now()}`;
  const recipients = recipient_ids.map((recId: string) => {
    const usr = store.users.find((u: any) => u.id === recId);
    return {
      id: `dr-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      disposition_id: dispId,
      recipient_id: recId,
      recipient_role: usr ? usr.department : 'Staf Terkait',
      status: 'belum_dibaca',
      read_at: null,
      completed_at: null
    };
  });

  const newDisp = {
    id: dispId,
    incoming_letter_id: letter.id,
    sender_id: req.authUser.id,
    instruction,
    priority: priority || 'biasa',
    deadline: deadline || null,
    status: 'dalam_proses',
    completion_notes: '',
    completed_at: null,
    created_at: new Date().toISOString(),
    recipients,
    updates: []
  };

  store.dispositions.unshift(newDisp);
  letter.status = 'didisposisikan';

  recipient_ids.forEach((rId: string) => {
    store.notifications.unshift({
      id: `notif-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      user_id: rId,
      title: 'Disposisi Surat Baru',
      message: `${req.authUser.full_name} mendisposisikan surat "${letter.subject}": ${instruction}`,
      type: 'disposition_new',
      reference_id: dispId,
      reference_type: 'disposition',
      is_read: false,
      created_at: new Date().toISOString()
    });
  });

  store.activityLogs.unshift({
    id: `act-${Date.now()}`,
    user_name: req.authUser.full_name,
    action: 'CREATE_DISPOSITION',
    description: `Memberikan disposisi untuk surat ${letter.agenda_number}`,
    timestamp: new Date().toISOString()
  });

  saveData(store);
  return res.status(201).json(newDisp);
});

app.post('/api/v1/dispositions/:id/updates', requireAuth, (req: AuthedRequest, res: Response) => {
  const disp = store.dispositions.find((d: any) => d.id === req.params.id);
  if (!disp) return res.status(404).json({ error: 'Disposisi tidak ditemukan' });

  const isAssigned = (disp.recipients || []).some((r: any) => r.recipient_id === req.authUser.id);
  if (!isAssigned && req.authUser.role !== 'admin' && req.authUser.role !== 'principal') {
    return res.status(403).json({ error: 'Anda tidak ditugaskan pada disposisi ini.' });
  }

  const { note, attachment_path, is_completed } = req.body || {};
  if (!note || !String(note).trim()) {
    return res.status(400).json({ error: 'Catatan tindak lanjut wajib diisi.' });
  }

  const update = {
    id: `du-${Date.now()}`,
    user_id: req.authUser.id,
    note: String(note).trim(),
    attachment_path: attachment_path || '',
    created_at: new Date().toISOString()
  };

  disp.updates.push(update);

  const rec = disp.recipients.find((r: any) => r.recipient_id === req.authUser.id);
  if (rec) {
    rec.status = is_completed ? 'selesai' : 'sedang_dikerjakan';
    if (is_completed) rec.completed_at = new Date().toISOString();
  }

  if (is_completed) {
    const allDone =
      disp.recipients.every((r: any) => r.status === 'selesai') ||
      req.authUser.role === 'admin' ||
      req.authUser.role === 'principal';
    if (allDone) {
      disp.status = 'selesai';
      disp.completed_at = new Date().toISOString();
      disp.completion_notes = String(note).trim();

      const inc = store.incomingLetters.find((l: any) => l.id === disp.incoming_letter_id);
      if (inc) inc.status = 'selesai';
    }
  }

  store.activityLogs.unshift({
    id: `act-${Date.now()}`,
    user_name: req.authUser.full_name,
    action: is_completed ? 'COMPLETE_DISPOSITION' : 'UPDATE_DISPOSITION',
    description: `${is_completed ? 'Menyelesaikan' : 'Memperbarui progres'} disposisi ${disp.id}`,
    timestamp: new Date().toISOString()
  });

  saveData(store);

  const populatedUpdates = (disp.updates || []).map((upd: any) => {
    const u = store.users.find((usr: any) => usr.id === upd.user_id);
    return { ...upd, user: u ? sanitizeUser(u) : undefined };
  });

  return res.json({
    message: 'Progres berhasil diperbarui',
    disposition: { ...disp, updates: populatedUpdates }
  });
});

app.delete('/api/v1/dispositions/:id', requireAuth, requireRole('admin', 'principal'), (req: AuthedRequest, res: Response) => {
  const index = store.dispositions.findIndex((d: any) => d.id === req.params.id);
  if (index === -1) return res.status(404).json({ error: 'Disposisi tidak ditemukan' });
  const [deleted] = store.dispositions.splice(index, 1);
  saveData(store);
  return res.json({ message: 'Disposisi berhasil dihapus', disposition: deleted });
});

// 7. Outgoing Letters (Workflow & Issuance)
app.get('/api/v1/outgoing-letters', requireAuth, (req: AuthedRequest, res: Response) => {
  let list = [...store.outgoingLetters];
  const q = req.query.q ? String(req.query.q).toLowerCase() : '';
  const status = req.query.status ? String(req.query.status) : '';

  if (q) {
    list = list.filter(
      (l: any) =>
        l.subject.toLowerCase().includes(q) ||
        (l.reference_number && l.reference_number.toLowerCase().includes(q)) ||
        l.draft_number.toLowerCase().includes(q) ||
        l.recipient_name.toLowerCase().includes(q)
    );
  }
  if (status && status !== 'all') {
    list = list.filter((l: any) => l.status === status);
  }

  const populated = list.map((l: any) => {
    const lType = store.letterTypes.find((t: any) => t.id === l.letter_type_id);
    const creator = store.users.find((u: any) => u.id === l.creator_id);
    const approver = store.users.find((u: any) => u.id === l.approver_id);
    return {
      ...l,
      letter_type: lType,
      creator: creator ? sanitizeUser(creator) : undefined,
      approver: approver ? sanitizeUser(approver) : undefined
    };
  });

  return res.json(populated);
});

app.get('/api/v1/outgoing-letters/:id', requireAuth, (req: AuthedRequest, res: Response) => {
  const letter = store.outgoingLetters.find((l: any) => l.id === req.params.id);
  if (!letter) return res.status(404).json({ error: 'Surat keluar tidak ditemukan' });
  const lType = store.letterTypes.find((t: any) => t.id === letter.letter_type_id);
  const creator = store.users.find((u: any) => u.id === letter.creator_id);
  const approver = store.users.find((u: any) => u.id === letter.approver_id);
  return res.json({
    ...letter,
    letter_type: lType,
    creator: creator ? sanitizeUser(creator) : undefined,
    approver: approver ? sanitizeUser(approver) : undefined
  });
});

app.post('/api/v1/outgoing-letters', requireAuth, (req: AuthedRequest, res: Response) => {
  const { subject, recipient_name } = req.body || {};
  if (!subject || !recipient_name) {
    return res.status(400).json({ error: 'Perihal dan penerima surat wajib diisi.' });
  }

  store.sequenceCounters.draft = (store.sequenceCounters.draft || 0) + 1;
  const draftNum = `DRAFT-${new Date().getFullYear()}-${String(store.sequenceCounters.draft).padStart(4, '0')}`;

  const newLetter = {
    id: `out-${Date.now()}`,
    reference_number: null,
    draft_number: draftNum,
    ...req.body,
    creator_id: req.authUser.id,
    creation_date: new Date().toISOString().split('T')[0],
    issued_date: null,
    status: 'draft',
    revision_notes: '',
    rejection_notes: '',
    created_at: new Date().toISOString()
  };

  store.outgoingLetters.unshift(newLetter);
  saveData(store);
  return res.status(201).json(newLetter);
});

app.put('/api/v1/outgoing-letters/:id', requireAuth, (req: AuthedRequest, res: Response) => {
  const index = store.outgoingLetters.findIndex((l: any) => l.id === req.params.id);
  if (index === -1) return res.status(404).json({ error: 'Surat tidak ditemukan' });
  const existing = store.outgoingLetters[index];

  if (existing.creator_id !== req.authUser.id && req.authUser.role !== 'admin') {
    return res.status(403).json({ error: 'Anda tidak memiliki izin mengubah draf surat ini.' });
  }
  if (existing.status === 'diterbitkan' || existing.status === 'disetujui') {
    return res.status(400).json({ error: 'Surat yang telah disetujui/diterbitkan tidak dapat diubah.' });
  }

  const { id, draft_number, reference_number, status, creator_id, approver_id, created_at, ...allowedUpdates } = req.body || {};
  store.outgoingLetters[index] = {
    ...existing,
    ...allowedUpdates,
    updated_at: new Date().toISOString()
  };
  saveData(store);
  return res.json(store.outgoingLetters[index]);
});

app.delete('/api/v1/outgoing-letters/:id', requireAuth, (req: AuthedRequest, res: Response) => {
  const index = store.outgoingLetters.findIndex((l: any) => l.id === req.params.id);
  if (index === -1) return res.status(404).json({ error: 'Surat tidak ditemukan' });
  const existing = store.outgoingLetters[index];

  if (existing.creator_id !== req.authUser.id && req.authUser.role !== 'admin') {
    return res.status(403).json({ error: 'Anda tidak memiliki izin menghapus surat ini.' });
  }
  if (existing.status === 'diterbitkan') {
    return res.status(400).json({ error: 'Surat resmi yang sudah diterbitkan tidak dapat dihapus.' });
  }

  const [deleted] = store.outgoingLetters.splice(index, 1);
  saveData(store);
  return res.json({ message: 'Surat keluar berhasil dihapus', letter: deleted });
});

// Outgoing Workflow: Submit -> Review (TU) -> Approve/Revision/Reject (Kepsek) -> Issue (TU)
app.post('/api/v1/outgoing-letters/:id/submit', requireAuth, (req: AuthedRequest, res: Response) => {
  const letter = store.outgoingLetters.find((l: any) => l.id === req.params.id);
  if (!letter) return res.status(404).json({ error: 'Surat tidak ditemukan' });
  if (letter.creator_id !== req.authUser.id && req.authUser.role !== 'admin') {
    return res.status(403).json({ error: 'Hanya pembuat draf atau Admin TU yang dapat mengajukan surat ini.' });
  }
  if (letter.status !== 'draft' && letter.status !== 'perlu_revisi') {
    return res.status(400).json({ error: 'Hanya draf atau surat perlu revisi yang dapat diajukan.' });
  }

  letter.status = 'diajukan';
  store.notifications.unshift({
    id: `notif-${Date.now()}`,
    user_id: 'u-admin-01',
    title: 'Pengajuan Surat Keluar Baru',
    message: `${req.authUser.full_name} mengajukan draf "${letter.subject}" untuk pemeriksaan Tata Usaha.`,
    type: 'approval_needed',
    reference_id: letter.id,
    reference_type: 'outgoing_letter',
    is_read: false,
    created_at: new Date().toISOString()
  });

  saveData(store);
  return res.json({ message: 'Surat berhasil diajukan untuk pemeriksaan TU', letter });
});

app.post('/api/v1/outgoing-letters/:id/review', requireAuth, requireRole('admin'), (req: AuthedRequest, res: Response) => {
  const letter = store.outgoingLetters.find((l: any) => l.id === req.params.id);
  if (!letter) return res.status(404).json({ error: 'Surat tidak ditemukan' });
  if (letter.status !== 'diajukan' && letter.status !== 'draft') {
    return res.status(400).json({ error: 'Surat tidak berada pada tahap pemeriksaan TU.' });
  }

  letter.status = 'menunggu_persetujuan';
  letter.reviewer_id = req.authUser.id;

  store.notifications.unshift({
    id: `notif-${Date.now()}`,
    user_id: 'u-principal-01',
    title: 'Surat Menunggu Persetujuan',
    message: `Pengajuan surat "${letter.subject}" telah diperiksa TU dan menunggu persetujuan Kepala Sekolah`,
    type: 'approval_needed',
    reference_id: letter.id,
    reference_type: 'outgoing_letter',
    is_read: false,
    created_at: new Date().toISOString()
  });

  store.activityLogs.unshift({
    id: `act-${Date.now()}`,
    user_name: req.authUser.full_name,
    action: 'REVIEW_LETTER',
    description: `Memeriksa kelengkapan draf ${letter.draft_number} dan meneruskan ke Kepala Sekolah`,
    timestamp: new Date().toISOString()
  });

  saveData(store);
  return res.json({ message: 'Surat berhasil diperiksa TU dan diteruskan ke Kepala Sekolah', letter });
});

app.post('/api/v1/outgoing-letters/:id/approve', requireAuth, requireRole('principal'), (req: AuthedRequest, res: Response) => {
  const letter = store.outgoingLetters.find((l: any) => l.id === req.params.id);
  if (!letter) return res.status(404).json({ error: 'Surat tidak ditemukan' });
  if (letter.status !== 'menunggu_persetujuan' && letter.status !== 'diajukan' && letter.status !== 'diperiksa_tu') {
    return res.status(400).json({ error: 'Surat belum siap atau sudah diproses.' });
  }

  letter.status = 'disetujui';
  letter.approver_id = req.authUser.id;
  letter.revision_notes = '';

  store.notifications.unshift({
    id: `notif-${Date.now()}`,
    user_id: letter.creator_id,
    title: 'Surat Disetujui Kepala Sekolah',
    message: `Surat "${letter.subject}" telah disetujui Kepala Sekolah. Petugas TU dapat menerbitkan nomor surat resmi.`,
    type: 'approved',
    reference_id: letter.id,
    reference_type: 'outgoing_letter',
    is_read: false,
    created_at: new Date().toISOString()
  });

  store.activityLogs.unshift({
    id: `act-${Date.now()}`,
    user_name: req.authUser.full_name,
    action: 'APPROVE_LETTER',
    description: `Menyetujui surat ${letter.draft_number} (${letter.subject})`,
    timestamp: new Date().toISOString()
  });

  saveData(store);
  return res.json({ message: 'Surat berhasil disetujui Kepala Sekolah', letter });
});

app.post('/api/v1/outgoing-letters/:id/request-revision', requireAuth, requireRole('admin', 'principal'), (req: AuthedRequest, res: Response) => {
  const letter = store.outgoingLetters.find((l: any) => l.id === req.params.id);
  if (!letter) return res.status(404).json({ error: 'Surat tidak ditemukan' });

  const notes = String(req.body?.notes || '').trim();
  if (!notes) {
    return res.status(400).json({ error: 'Catatan revisi wajib diisi.' });
  }

  letter.status = 'perlu_revisi';
  letter.revision_notes = notes;

  store.notifications.unshift({
    id: `notif-${Date.now()}`,
    user_id: letter.creator_id,
    title: 'Surat Perlu Revisi',
    message: `Surat "${letter.subject}" dikembalikan oleh ${req.authUser.full_name} untuk revisi: ${notes}`,
    type: 'revision_requested',
    reference_id: letter.id,
    reference_type: 'outgoing_letter',
    is_read: false,
    created_at: new Date().toISOString()
  });

  saveData(store);
  return res.json({ message: 'Permintaan revisi berhasil dikirim', letter });
});

app.post('/api/v1/outgoing-letters/:id/reject', requireAuth, requireRole('admin', 'principal'), (req: AuthedRequest, res: Response) => {
  const letter = store.outgoingLetters.find((l: any) => l.id === req.params.id);
  if (!letter) return res.status(404).json({ error: 'Surat tidak ditemukan' });

  const notes = String(req.body?.notes || '').trim();
  if (!notes) {
    return res.status(400).json({ error: 'Alasan penolakan wajib diisi.' });
  }

  letter.status = 'ditolak';
  letter.rejection_notes = notes;

  store.notifications.unshift({
    id: `notif-${Date.now()}`,
    user_id: letter.creator_id,
    title: 'Surat Ditolak',
    message: `Surat "${letter.subject}" ditolak oleh ${req.authUser.full_name}: ${notes}`,
    type: 'rejected',
    reference_id: letter.id,
    reference_type: 'outgoing_letter',
    is_read: false,
    created_at: new Date().toISOString()
  });

  saveData(store);
  return res.json({ message: 'Surat telah ditolak', letter });
});

app.post('/api/v1/outgoing-letters/:id/issue', requireAuth, requireRole('admin'), (req: AuthedRequest, res: Response) => {
  const letter = store.outgoingLetters.find((l: any) => l.id === req.params.id);
  if (!letter) return res.status(404).json({ error: 'Surat tidak ditemukan' });
  if (letter.status !== 'disetujui') {
    return res.status(400).json({ error: 'Hanya surat berstatus disetujui yang dapat diterbitkan nomor resminya' });
  }
  if (letter.reference_number) {
    return res.status(400).json({ error: 'Surat ini sudah memiliki nomor surat resmi.' });
  }

  store.sequenceCounters.outgoing = (store.sequenceCounters.outgoing || 0) + 1;
  const seqNum = String(store.sequenceCounters.outgoing).padStart(3, '0');
  const now = new Date();
  const monthRom = toRoman(now.getMonth() + 1);
  const year = now.getFullYear();
  const dept = String(req.body?.dept_code || 'TU').toUpperCase();
  const schoolCode = deriveSchoolCode(store.schoolSettings);

  const officialRefNumber = `${seqNum}/${schoolCode}/${dept}/${monthRom}/${year}`;
  letter.reference_number = officialRefNumber;
  letter.issued_date = now.toISOString().split('T')[0];
  letter.status = 'diterbitkan';

  store.activityLogs.unshift({
    id: `act-${Date.now()}`,
    user_name: req.authUser.full_name,
    action: 'ISSUE_LETTER',
    description: `Menerbitkan nomor surat resmi ${officialRefNumber} untuk ${letter.subject}`,
    timestamp: new Date().toISOString()
  });

  saveData(store);
  return res.json({
    message: 'Nomor surat resmi berhasil diterbitkan',
    reference_number: officialRefNumber,
    letter
  });
});

// 8. Letter Templates
app.get('/api/v1/letter-templates', requireAuth, (_req, res) => {
  return res.json(store.letterTemplates);
});

// 9. Dashboard Summary
app.get('/api/v1/reports/summary', requireAuth, (_req, res) => {
  const totalInc = store.incomingLetters.length;
  const totalOut = store.outgoingLetters.length;
  const pendingApprovals = store.outgoingLetters.filter(
    (l: any) => l.status === 'menunggu_persetujuan' || l.status === 'diajukan'
  ).length;
  const activeDispositions = store.dispositions.filter((d: any) => d.status !== 'selesai').length;
  const overdueCount = store.dispositions.filter((d: any) => {
    if (d.status === 'selesai' || !d.deadline) return false;
    return new Date(d.deadline) < new Date();
  }).length;

  const typeCounts: Record<string, number> = {};
  store.incomingLetters.forEach((l: any) => {
    const t = store.letterTypes.find((lt: any) => lt.id === l.letter_type_id)?.name || 'Lainnya';
    typeCounts[t] = (typeCounts[t] || 0) + 1;
  });
  store.outgoingLetters.forEach((l: any) => {
    const t = store.letterTypes.find((lt: any) => lt.id === l.letter_type_id)?.name || 'Lainnya';
    typeCounts[t] = (typeCounts[t] || 0) + 1;
  });

  const grandTotal = totalInc + totalOut || 1;
  const typeDistribution = Object.entries(typeCounts).map(([name, count]) => ({
    name,
    count,
    percentage: Math.round((count / grandTotal) * 100)
  }));

  return res.json({
    total_incoming: totalInc,
    total_outgoing: totalOut,
    pending_approvals: pendingApprovals,
    active_dispositions: activeDispositions,
    overdue_count: overdueCount,
    recent_activities: store.activityLogs.slice(0, 8),
    letter_types_distribution: typeDistribution,
    monthly_stats: [
      { month: 'Mei', incoming: 18, outgoing: 12 },
      { month: 'Jun', incoming: 22, outgoing: 15 },
      { month: 'Jul', incoming: 30, outgoing: 24 },
      { month: 'Agt', incoming: 26, outgoing: 19 },
      { month: 'Sep', incoming: 34, outgoing: 28 },
      { month: 'Okt', incoming: totalInc, outgoing: totalOut }
    ]
  });
});

// Archives
app.get('/api/v1/archives', requireAuth, (req: AuthedRequest, res: Response) => {
  const q = req.query.q ? String(req.query.q).toLowerCase() : '';
  const type = req.query.type ? String(req.query.type).toLowerCase() : 'all';
  const year = req.query.year ? String(req.query.year) : 'all';

  let list: any[] = [];

  if (type === 'all' || type === 'masuk') {
    store.incomingLetters.forEach((l: any) => {
      const lType = store.letterTypes.find((t: any) => t.id === l.letter_type_id);
      const dStr = l.received_date || l.letter_date || l.created_at;
      const yr = dStr ? dStr.substring(0, 4) : '2025';
      list.push({
        id: l.id,
        source_type: 'masuk',
        agenda_number: l.agenda_number,
        letter_number: l.letter_number,
        type_name: lType?.name || 'Surat Masuk',
        subject: l.subject,
        sender_or_recipient: l.sender_name,
        date: l.received_date || l.letter_date,
        year: yr,
        status: l.status,
        file_name: l.file_name || `${l.agenda_number.replace(/\//g, '_')}.pdf`,
        file_path: l.file_path || ''
      });
    });
  }

  if (type === 'all' || type === 'keluar') {
    store.outgoingLetters.forEach((l: any) => {
      const lType = store.letterTypes.find((t: any) => t.id === l.letter_type_id);
      const dStr = l.issued_date || l.creation_date || l.created_at;
      const yr = dStr ? dStr.substring(0, 4) : '2025';
      list.push({
        id: l.id,
        source_type: 'keluar',
        agenda_number: l.draft_number,
        letter_number: l.reference_number || l.draft_number,
        type_name: lType?.name || 'Surat Keluar',
        subject: l.subject,
        sender_or_recipient: l.recipient_name,
        date: l.issued_date || l.creation_date,
        year: yr,
        status: l.status,
        file_name: l.file_name || `${(l.reference_number || l.draft_number).replace(/\//g, '_')}.pdf`,
        file_path: l.file_path || ''
      });
    });
  }

  if (year !== 'all') {
    list = list.filter((a: any) => a.year === year);
  }

  if (q) {
    list = list.filter(
      (a: any) =>
        a.subject.toLowerCase().includes(q) ||
        a.letter_number.toLowerCase().includes(q) ||
        a.agenda_number.toLowerCase().includes(q) ||
        a.sender_or_recipient.toLowerCase().includes(q) ||
        a.type_name.toLowerCase().includes(q)
    );
  }

  list.sort((a, b) => new Date(b.date || 0).getTime() - new Date(a.date || 0).getTime());

  return res.json(list);
});

// 10. Notifications (Strictly scoped to authenticated user)
app.get('/api/v1/notifications', requireAuth, (req: AuthedRequest, res: Response) => {
  const userNotifs = store.notifications.filter((n: any) => n.user_id === req.authUser.id);
  return res.json(userNotifs);
});

app.patch('/api/v1/notifications/:id/read', requireAuth, (req: AuthedRequest, res: Response) => {
  const notif = store.notifications.find(
    (n: any) => n.id === req.params.id && n.user_id === req.authUser.id
  );
  if (!notif) return res.status(404).json({ error: 'Notifikasi tidak ditemukan.' });
  notif.is_read = true;
  saveData(store);
  return res.json({ message: 'Notifikasi ditandai dibaca' });
});

app.patch('/api/v1/notifications/read-all', requireAuth, (req: AuthedRequest, res: Response) => {
  store.notifications.forEach((n: any) => {
    if (n.user_id === req.authUser.id) n.is_read = true;
  });
  saveData(store);
  return res.json({ message: 'Semua notifikasi ditandai dibaca' });
});

// 11. Activity Audit Log
app.get('/api/v1/audit-logs', requireAuth, requireRole('admin', 'principal'), (_req, res) => {
  return res.json(store.activityLogs);
});

// Mount Vite middleware in development mode
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[SIMAS Server] Berjalan pada port ${PORT} (http://localhost:${PORT})`);
  });
}

startServer().catch(err => {
  console.error('[SIMAS Server Error]:', err);
});
