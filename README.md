# SIMAS (Sistem Manajemen Surat Sekolah)

**SIMAS** adalah aplikasi administrasi persuratan sekolah berbasis web yang dirancang untuk mendigitalisasi alur kerja tata usaha dan pimpinan sekolah secara tertib, cepat, dan aman—mulai dari pencatatan surat masuk, disposisi digital, pengajuan dan verifikasi berjenjang surat keluar, penerbitan nomor surat resmi, pengarsipan digital, hingga pelaporan Excel dan PDF ber-kop resmi sekolah.

---

## 1. Fitur Utama

- **Dashboard Berbasis Peran (Role-Based):**
  - **Admin / Tata Usaha (TU):** Ringkasan surat masuk/keluar, surat menunggu pemeriksaan TU atau penerbitan nomor resmi, antrean disposisi aktif/terlambat, dan statistik bulanan.
  - **Kepala Sekolah:** Prioritas pengajuan yang menunggu persetujuan pimpinan, surat masuk perlu disposisi, serta pantauan disposisi aktif dan terlambat.
  - **Guru / Staf:** Ringkasan pengajuan pribadi (termasuk catatan revisi), status alur persetujuan, dan tugas disposisi yang ditugaskan.
- **Surat Masuk & Buku Agenda:** Pencatatan surat masuk dengan nomor agenda otomatis, filter rentang tanggal/status/jenis surat, pencarian dengan debounce, unggah pindaian lampiran (PDF/JPG/PNG maks. 5 MB dengan kompresi gambar & progress bar), dan ekspor buku agenda.
- **Disposisi Digital:** Pembuatan lembar disposisi dari surat masuk ke multi-penerima, batas waktu tindak lanjut, pelaporan progres lengkap dengan lampiran bukti, serta cetak lembar disposisi PDF.
- **Surat Keluar & Alur Persetujuan Berjenjang:**
  - Alur jelas dengan *Workflow Stepper*: **Draft → Pemeriksaan TU → Persetujuan Kepala Sekolah → Nomor Resmi Terbit**.
  - Mendukung permintaan revisi dengan catatan, penolakan, dialog konfirmasi sebelum penomoran resmi, serta pratinjau & unduh **PDF** / **Word (.doc)** dengan Kop Surat dinas dinamis dari `school_settings`.
- **Pencarian Global (`Ctrl+K` / `Cmd+K`):** Hasil pencarian terkelompok otomatis untuk Surat Masuk, Surat Keluar, dan Disposisi.
- **Template Surat, Arsip Digital & Laporan:** Generator template bervariabel dinamis, arsip digital berdasarkan tahun/ordner/retensi, serta rekap laporan surat masuk, surat keluar, klasifikasi, status, disposisi, dan persetujuan dalam format `.xlsx` dan `.pdf`.
- **Pusat Notifikasi, Profil & Audit Log:** Notifikasi terhubung ke tugas tertunda, badge sidebar real-time, ubah kata sandi mandiri pada Profil Saya, manajemen pengguna, pengaturan identitas sekolah, serta rekam jejak audit sistem.

---

## 2. Arsitektur & Teknologi

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons, jsPDF (`jspdf-autotable`), SheetJS (`xlsx`), dengan *code-splitting* (`React.lazy` & `Suspense`).
- **Backend Utama (Produksi):** Golang 1.22, Gin Web Framework, GORM ORM, JWT (`golang-jwt/jwt/v5`), Excelize.
- **Server Runtime & API Preview (`server.ts`):** Express.js (`tsx server.ts`) pada port `3000` yang melayani SPA Vite dan endpoint `/api/v1/*` untuk mode pengembangan/preview terpadu.
- **Database:** PostgreSQL 16 (port internal `5432`) dengan migrasi terstruktur di `backend/migrations/`, atau PostgreSQL cloud (seperti Neon) melalui `DATABASE_URL`.
- **Containerization:** Docker multi-stage build & Docker Compose (`db`, `backend`, `frontend`).

---

## 3. Keamanan & Kesiapan Produksi

- **Autentikasi Sesi Aman:** Token JWT dikelola dengan cookie `HttpOnly` (`simas_session`) dan penyimpanan token di memori (*in-memory*), tanpa menyimpan token mentah di `localStorage` atau `sessionStorage`.
- **Hashing Kata Sandi:** Menggunakan `scrypt` dengan salt acak per pengguna (server runtime) dan `bcrypt`/`argon2id` pada layanan Go.
- **Proteksi Brute-Force (Rate Limiting):** Pembatasan percobaan login berulang dan penguncian sementara akun/IP (`HTTP 429`) setelah kegagalan berturut-turut.
- **Penegakan RBAC & Kepemilikan di Backend:** Seluruh pembatasan akses peran (`admin`, `principal`, `staff`) dan kepemilikan dokumen diverifikasi langsung di endpoint API, bukan hanya di tampilan antarmuka.
- **Validasi Unggahan Berkas:** Membatasi format unggahan hanya untuk **PDF, JPG, dan PNG** maksimal **5 MB** beserta verifikasi *magic bytes* di sisi server.
- **Keamanan Tambahan:** Proteksi CORS berbasis origin/allowlist, security headers (`X-Content-Type-Options`, `Referrer-Policy`), sanitasi *spreadsheet formula injection* pada ekspor `.xlsx`, serta fitur *quick-fill* akun uji coba yang **hanya muncul pada mode development** (`import.meta.env.DEV`).

---

## 4. Matriks Hak Akses (RBAC)

| Modul & Fitur | Admin / Tata Usaha (TU) | Kepala Sekolah | Guru / Staf |
| :--- | :---: | :---: | :---: |
| **Dashboard Khusus Role** | ✅ Statistik Lengkap | ✅ Pengawasan & Keputusan | ✅ Pengajuan & Tugas Saya |
| **Surat Masuk** | ✅ Catat, Edit, Hapus | 👁️ Lihat & Disposisi | 👁️ Lihat Terkait |
| **Disposisi Digital** | ✅ Buat / Kelola / Hapus | ✅ Buat Instruksi | 📝 Laporkan Progres |
| **Draft Surat Keluar** | ✅ Buat, Edit, Hapus | 👁️ Tinjau Pengajuan | ✅ Ajukan & Edit Milik Sendiri |
| **Pemeriksaan Naskah TU** | ✅ Verifikasi / Minta Revisi | — | — |
| **Persetujuan Kepala Sekolah** | — | ✅ Setujui / Revisi / Tolak | — |
| **Penerbitan Nomor Resmi** | ✅ Alokasikan Nomor Resmi | — | — |
| **Template & Pratinjau Kop** | ✅ Gunakan & Pratinjau | ✅ Gunakan & Pratinjau | ✅ Gunakan & Pratinjau |
| **Arsip Digital & Retensi** | ✅ Kelola & Ekspor | 👁️ Akses & Unduh | 👁️ Arsip Terpublikasi |
| **Laporan (Excel / PDF)** | ✅ Seluruh Rekapitulasi | ✅ Laporan Manajerial | 👁️ Rekap Terbatas |
| **Manajemen Pengguna** | ✅ Tambah & Status Akun | — | — |
| **Pengaturan Sekolah & Kop** | ✅ Ubah Identitas & Format | — | — |
| **Audit Log Sistem** | ✅ Pantau Jejak Digital | — | — |

---

## 5. Akun Uji Coba (Khusus Mode Development)

Pada lingkungan pengembangan lokal, tersedia akun seed bawaan (kata sandi awal dapat dikonfigurasi melalui `SEED_DEFAULT_PASSWORD` di environment, default lokal `password123`):

1. **Admin / Tata Usaha (TU)** — `admin_tu`
2. **Kepala Sekolah** — `kepala_sekolah`
3. **Guru / Staf** — `guru_staf` (`waka_kurikulum`, `waka_kesiswaan` juga tersedia)

> **Catatan Produksi:** Tombol *Uji Coba Cepat* pada halaman login otomatis disembunyikan pada build produksi. Pastikan mengatur `JWT_SECRET` acak yang kuat serta mengubah kata sandi seluruh akun default melalui menu **Profil Saya → Ubah Kata Sandi** sebelum digunakan di lingkungan produksi.

---

## 6. Struktur Direktori Proyek

```text
.
├── backend/                  # Layanan API Golang (Gin + GORM + PostgreSQL)
│   ├── cmd/api/              # Entry point server Go
│   ├── internal/             # Handler, repository, model, middleware
│   ├── migrations/           # Skema SQL PostgreSQL
│   ├── tests/                # Unit test alur surat & penomoran
│   ├── Dockerfile
│   └── go.mod
├── docker/                   # Konfigurasi pendukung container/nginx
├── src/                      # Aplikasi Frontend React + TypeScript
│   ├── components/           # Komponen UI reusable, layout, modal, stepper, upload
│   ├── context/              # AuthContext & ToastContext
│   ├── hooks/                # Custom hooks (useDebounce, dll)
│   ├── pages/                # Halaman fitur (Dashboard, Surat, Disposisi, Arsip, dll)
│   ├── services/             # HTTP API client (/api/v1)
│   ├── types/                # Definisi tipe TypeScript
│   └── utils/                # Format tanggal, kompresi file, ekspor PDF/Word/Excel
├── server.ts                 # Server Express + Vite middleware (port 3000)
├── docker-compose.yml        # Orkestrasi db, backend, dan frontend
├── .env.example              # Template variabel lingkungan
└── package.json
```

---

## 7. Menjalankan Aplikasi

### A. Menggunakan Docker Compose

**Prasyarat:** Docker Engine 24+ dan Docker Compose v2+.

1. Salin file konfigurasi environment dan lengkapi variabel rahasia (`DB_PASSWORD`, `JWT_SECRET`, `JWT_REFRESH_SECRET`):
   ```bash
   cp .env.example .env
   ```
2. Bangun dan jalankan seluruh container:
   ```bash
   docker compose up --build -d
   ```
3. Periksa status layanan:
   ```bash
   docker compose ps
   ```
4. Akses aplikasi melalui browser:
   - **Aplikasi Web (Frontend):** `http://localhost:3000`
   - **Backend API (Internal / Docker):** `http://localhost:8080/api/v1`

Untuk menghentikan seluruh container:
```bash
docker compose down
```

### B. Mode Development Lokal (Tanpa Docker)

1. **Frontend + Server Express Dev (Port 3000):**
   ```bash
   npm install
   npm run dev
   ```
2. **Backend Golang (Opsional jika menjalankan service Go + PostgreSQL terpisah):**
   ```bash
   cd backend
   go mod download
   go run cmd/api/main.go
   ```

---

## 8. Pengujian & Build

- **Pemeriksaan Tipe TypeScript (`tsc --noEmit`):**
  ```bash
  npm run lint
  ```
- **Build Produksi Frontend:**
  ```bash
  npm run build
  ```
- **Unit Test Backend Golang:**
  ```bash
  cd backend
  go test -v ./tests/...
  ```

---

## 9. Skema Database PostgreSQL

Migrasi di `backend/migrations/000001_init_schema.up.sql` menyediakan 16 tabel relasional:
1. `users` — Data pengguna, kredensial, dan peran (`admin`, `principal`, `staff`).
2. `refresh_tokens` — Pengelolaan token refresh sesi login.
3. `school_settings` — Identitas sekolah dinamis, NPSN, alamat, kepala sekolah, kop surat, dan format penomoran.
4. `letter_types` — Klasifikasi jenis surat (Undangan, Tugas, Pemberitahuan, SK, dll).
5. `incoming_letters` — Buku agenda surat masuk dan metadata lampiran.
6. `outgoing_letters` — Naskah surat keluar dan status alur persetujuan berjenjang.
7. `letter_attachments` — Lampiran berkas pendukung surat.
8. `dispositions` — Instruksi disposisi pimpinan.
9. `disposition_recipients` — Daftar penerima disposisi beserta status baca/selesai.
10. `disposition_updates` — Catatan dan bukti tindak lanjut disposisi.
11. `letter_approvals` — Riwayat pemeriksaan, persetujuan, permintaan revisi, dan penolakan.
12. `letter_templates` — Template naskah dinas dengan variabel placeholder.
13. `letter_number_sequences` — Counter penomoran otomatis yang aman dari *race condition*.
14. `notifications` — Notifikasi tugas dan pengingat pengguna.
15. `activity_logs` — Audit log seluruh tindakan penting pengguna.
16. `archive_records` — Indeks arsip digital dan masa retensi dokumen.

---

## 10. Backup & Pemulihan Database

- **Backup PostgreSQL:**
  ```bash
  docker exec -t simas_postgres pg_dump -U simas_user simas_db > backup_simas_$(date +%F).sql
  ```
- **Restore PostgreSQL:**
  ```bash
  docker exec -i simas_postgres psql -U simas_user simas_db < backup_simas_YYYY-MM-DD.sql
  ```

---

© 2026 SIMAS — Sistem Manajemen Surat Sekolah (Identitas sekolah dikonfigurasi dinamis melalui `school_settings`).
