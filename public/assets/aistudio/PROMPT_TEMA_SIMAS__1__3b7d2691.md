# Prompt: Tema SIMAS bergaya Eduplex (v2)

Ubah tampilan SIMAS (React 19 + TypeScript + Vite + Tailwind CSS v4) mengikuti gaya dashboard Eduplex: panel gelap, kanvas krem, aksen lime, kartu putih sangat bulat, chip ikon pastel.

**Batasan keras:** jangan ubah logika bisnis, endpoint `/api/v1`, RBAC, alur persetujuan, penomoran surat, atau struktur data. Pertahankan code-splitting (`React.lazy` + `Suspense`), hooks yang ada (misalnya `useDebounce`), dan sesi berbasis cookie `HttpOnly`. Jangan menyimpan token di `localStorage` atau `sessionStorage`.

## 1. Token desain (taruh di `@theme` pada `src/index.css`)
| Token | Nilai | Dipakai untuk |
| :--- | :--- | :--- |
| ink | `#1f1f33` | sidebar, bingkai luar, tombol utama, tab aktif |
| ink-soft | `#2e2e49` | hover tombol ink, kartu di atas latar ink |
| canvas | `#f4f4ef` | latar panel konten |
| lime | `#d4f25c` | menu aktif, CTA di atas latar gelap, sorotan grafik/kalender |
| lime-soft / lime-deep | `#ebf7b9` / `#5f7a0a` | status selesai, langkah stepper selesai |
| peach / peach-deep | `#fde0cf` / `#b4531f` | perlu tindakan, badge, pesan error |
| lilac / lilac-deep | `#e4dafb` / `#5b3fc4` | sedang diproses, tautan, avatar |
| sky | `#dbe7fb` | chip ikon netral |

- Font: Plus Jakarta Sans (satu keluarga). Judul `letter-spacing: -0.02em`.
- Radius: kartu `1.5rem`, panel konten `2rem`, tombol/input/pil `rounded-full`.
- Kartu putih tanpa border; hindari bayangan di setiap kartu.

## 2. Kerangka
- Latar halaman ink; sidebar menyatu dengan latar; panel konten krem melayang (`md:p-3`, `md:rounded-[2rem]`).
- **Sidebar:** item `rounded-full`; item aktif lime dengan teks ink; judul grup sentence case (bukan huruf kapital semua); badge peach/lilac; tombol Profil dan Keluar di bawah.
- **Navbar:** transparan di atas krem; pencarian putih bulat dengan petunjuk `Ctrl K`; tombol ikon dan avatar bulat; halaman aktif di breadcrumb berupa pil ink bertulisan lime.
- **Mobile (<768px):** navigasi bawah ink, ikon aktif lime, sidebar menjadi drawer, tabel scroll horizontal di dalam kontainernya.

## 3. Dashboard (per role)
Grid dua kolom: `minmax(0,1fr)` + `21rem`.
- **Kiri:** sapaan singkat (bukan banner besar); 4 kartu statistik (chip ikon pastel, satu angka besar, satu keterangan); grafik batang bulanan (masuk = ink, keluar = lime) dengan tooltip; daftar "Perlu tindakan" (maks. 5, klik menuju halaman terkait); daftar "Surat terbaru" dengan tab pil Semua/Masuk/Keluar.
- **Kanan:** kartu CTA ink dengan tombol lime sesuai role (Admin: Catat surat masuk, Kepsek: Buka persetujuan, Guru: Ajukan surat keluar); kalender bulan berjalan dengan titik tenggat disposisi; daftar disposisi; aktivitas terbaru.
- Isi kartu statistik: Admin (surat masuk, surat keluar, menunggu persetujuan, disposisi berjalan), Kepsek (menunggu keputusan, perlu disposisi, disposisi terlambat, disposisi berjalan), Guru (draf saya, perlu revisi, menunggu keputusan, tugas disposisi).
- Empty state: pesan ramah dan petunjuk aksi, bukan area kosong.

## 4. Komponen khusus
- **Status:** pil lembut dengan label sentence case. Peach = perlu tindakan/revisi, lilac = diproses/diperiksa, lime-soft = selesai/disetujui, abu = draf/arsip. Satu penanda per item.
- **Workflow Stepper surat keluar** (Draft → Pemeriksaan TU → Persetujuan Kepala Sekolah → Nomor Resmi Terbit): langkah selesai lime-soft dengan ikon centang, langkah aktif ink dengan teks lime, langkah berikutnya abu-abu. Tampilkan sebagai garis horizontal di desktop dan vertikal di mobile. Langkah ditolak/revisi memakai peach.
- **Upload berkas:** area drop sudut bulat; progress bar lime di atas trek abu; error "Format harus PDF, JPG, atau PNG, maks. 5 MB" berupa pil peach.
- **Pencarian global (`Ctrl+K`):** modal putih sudut `1.5rem`; hasil dikelompokkan Surat Masuk, Surat Keluar, Disposisi dengan judul grup sentence case; baris terpilih berlatar lime-soft.
- **Dialog konfirmasi** (hapus, tolak, alokasikan nomor resmi): tombol bahaya peach-deep, tombol utama ink, teks menjelaskan akibatnya, terutama bahwa nomor resmi tidak bisa diulang.
- **Toast:** pil bulat; sukses lime-soft, error peach, info lilac.
- **Loading:** skeleton krem sudut bulat, juga sebagai fallback `Suspense`.

## 5. Login
Panel kiri ink dengan ilustrasi gedung sekolah berwarna lime/lilac; panel kanan krem dengan input `rounded-full` dan tombol "Masuk" ink. Akun uji coba dan isian `password123` hanya tampil jika `import.meta.env.DEV`. "Lupa password?" menampilkan petunjuk menghubungi admin.

## 6. Pengecualian (jangan kena tema)
Kop surat, pratinjau surat, PDF, Word, dan area `@media print` tetap putih-hitam sesuai `school_settings`. Jangan menerapkan token tema ke ekspor `.xlsx` atau `.pdf`.

## 7. Kualitas
Responsif sampai 390px; fokus keyboard terlihat (outline lilac-deep); `aria-label` pada semua tombol ikon; `prefers-reduced-motion` dihormati; kontras teks minimal 4.5:1 (hindari teks abu muda di atas krem); ukuran teks minimal 12px; tidak ada gradasi dekoratif.

## 8. Cara kerja
Petakan warna lama (biru) ke token lewat pencarian-ganti agar semua halaman ikut berubah, lalu tulis ulang secara manual Sidebar, Navbar, LoginPage, dan DashboardPage. Setelah itu jalankan `npm run lint` dan `npm run build`, lalu periksa tampilan di 1440px dan 390px.
