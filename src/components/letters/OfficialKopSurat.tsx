import React from 'react';
import { SchoolSettings, OutgoingLetter } from '../../types';
import { formatDateIndo } from '../../utils/formatters';
import jayaRayaLogoImg from '../../assets/images/logo_jayaRaya.png';

interface OfficialKopSuratProps {
  settings: SchoolSettings;
  letter: OutgoingLetter;
  showAttachmentPage?: boolean;
}

export const OfficialKopSurat: React.FC<OfficialKopSuratProps> = ({
  settings,
  letter,
  showAttachmentPage = true
}) => {
  const governingBody = settings.governing_body || 'PEMERINTAH PROVINSI DAERAH KHUSUS IBUKOTA JAKARTA';
  const department = settings.department || 'DINAS PENDIDIKAN';
  const schoolName = settings.school_name || 'SEKOLAH MENENGAH KEJURUAN NEGERI 46 JAKARTA';
  const logoUrl = settings.logo_url || jayaRayaLogoImg;
  const postalCode = settings.postal_code || '13410';
  const city = settings.city || 'Jakarta Timur';

  const refNumber = letter.reference_number || `${letter.draft_number || 'DRAFT-2026-0046'} (Draft)`;
  const letterDate = formatDateIndo(letter.issued_date || letter.creation_date || new Date().toISOString());
  const urgency = letter.urgency || 'Penting';
  const enclosure = letter.enclosure || (letter.has_attachment_page ? '1 (Satu) Lembar' : '-');
  const signatoryTitle = letter.signatory_title || `Kepala ${schoolName.replace('SEKOLAH MENENGAH KEJURUAN NEGERI', 'SMK Negeri')}`;

  const defaultTembusan = letter.tembusan && letter.tembusan.length > 0 ? letter.tembusan : [
    'Kepala Suku Dinas Pendidikan Wilayah 1 Kota Administrasi Jakarta Timur',
    'Plt. Kepala Satuan Pelaksana Pendidikan Kecamatan Jatinegara'
  ];

  // Schedule items for Page 2 (Lampiran)
  const scheduleData = letter.attachment_schedule && letter.attachment_schedule.length > 0
    ? letter.attachment_schedule
    : [
        { no: 1, kegiatan: 'Kegiatan Program Sekolah', kelas: '1. Kelas X', waktu: '07.00 s.d. 09.00 WIB' },
        { no: 1, kegiatan: 'Kegiatan Program Sekolah', kelas: '2. Kelas XII', waktu: '09.30 s.d. 11.30 WIB' },
        { no: 1, kegiatan: 'Kegiatan Program Sekolah', kelas: '3. Kelas XI', waktu: '13.30 s.d. 15.00 WIB' },
        { no: 2, kegiatan: 'Wawancara Verifikasi KJP', kelas: '1. Kelas X', waktu: '09.00 s.d. 10.30 WIB' },
        { no: 2, kegiatan: 'Wawancara Verifikasi KJP', kelas: '2. Kelas XII', waktu: '11.30 s.d. 12.30 WIB' },
        { no: 2, kegiatan: 'Wawancara Verifikasi KJP', kelas: '3. Kelas XI', waktu: '12.30 s.d. 13.30 WIB' }
      ];

  const hasAttachment = letter.has_attachment_page !== false && (enclosure !== '-' || letter.attachment_title);

  return (
    <div className="space-y-8 print:space-y-0 text-black max-w-[850px] mx-auto select-text font-serif">
      {/* ============================================================ */}
      {/* HALAMAN 1 : NASKAH SURAT DINAS RESMI                         */}
      {/* ============================================================ */}
      <div className="bg-white p-8 sm:p-12 shadow-lg border border-slate-300 rounded-sm print:shadow-none print:border-none print:p-0 min-h-[1100px] flex flex-col justify-between">
        <div>
          {/* HEADER / KOP SURAT (SESUAI DOKUMEN DKI JAKARTA) */}
          <div className="relative pb-2">
            <div className="flex items-center gap-4 sm:gap-6">
              {/* Logo DKI Jakarta Jaya Raya */}
              <div className="w-24 h-28 shrink-0 flex items-center justify-center">
                <img
                  src={logoUrl}
                  alt="Logo Jaya Raya DKI Jakarta"
                  className="w-20 h-24 object-contain"
                  onError={(e: any) => {
                    // Fallback to embedded SVG if image path fails
                    e.target.src = '/src/assets/images/logo_dki_jakarta.svg';
                  }}
                />
              </div>

              {/* Teks Lembaga & Satuan Pendidikan */}
              <div className="text-center flex-1 pr-4">
                <h3 className="text-xs sm:text-sm font-bold tracking-wider uppercase leading-snug">
                  {governingBody}
                </h3>
                <h3 className="text-xs sm:text-sm font-bold tracking-wider uppercase leading-snug">
                  {department}
                </h3>
                <h1 className="text-sm sm:text-base md:text-[17px] font-extrabold tracking-normal uppercase leading-tight mt-0.5">
                  {schoolName}
                </h1>
                <p className="text-[11px] sm:text-xs text-black leading-tight mt-1">
                  {settings.address}
                </p>
                <p className="text-[10px] sm:text-[11px] text-black leading-tight">
                  NPSN: {settings.npsn} Telp/Fax {settings.phone} E-mail: {settings.email}
                </p>
                <p className="text-[10px] sm:text-[11px] text-black leading-tight">
                  Website:{' '}
                  <span className="underline cursor-pointer">{settings.website}</span>
                </p>
                <p className="text-[11px] sm:text-xs font-bold uppercase tracking-widest mt-0.5">
                  JAKARTA
                </p>
              </div>
            </div>

            {/* Garis Ganda Standar Tata Naskah Dinas (Tebal di atas, tipis di bawah) */}
            <div className="mt-3">
              <div className="border-t-[2.5px] border-black w-full" />
              <div className="border-t-[1px] border-black w-full mt-[2px]" />
            </div>

            {/* Kode Pos Kanan (Sesuai contoh PDF: Kode Pos : 13410) */}
            <div className="flex justify-end pt-1">
              <span className="text-[11px] sm:text-xs font-normal">
                Kode Pos : {postalCode}
              </span>
            </div>
          </div>

          {/* BARIS METADATA (NOMOR, SIFAT, LAMPIRAN, PERIHAL & TANGGAL, KEPADA YTH) */}
          <div className="mt-5 grid grid-cols-12 gap-2 text-xs sm:text-[13px] leading-relaxed">
            {/* Kolom Kiri: Nomor, Sifat, Lampiran, Perihal */}
            <div className="col-span-7 space-y-1">
              <div className="flex">
                <span className="w-20 sm:w-24 shrink-0 font-normal">Nomor</span>
                <span className="w-3 shrink-0">:</span>
                <span className="font-semibold font-mono tracking-tight">{refNumber}</span>
              </div>
              <div className="flex">
                <span className="w-20 sm:w-24 shrink-0 font-normal">Sifat</span>
                <span className="w-3 shrink-0">:</span>
                <span>{urgency}</span>
              </div>
              <div className="flex">
                <span className="w-20 sm:w-24 shrink-0 font-normal">Lampiran</span>
                <span className="w-3 shrink-0">:</span>
                <span>{enclosure}</span>
              </div>
              <div className="flex">
                <span className="w-20 sm:w-24 shrink-0 font-normal">Perihal</span>
                <span className="w-3 shrink-0">:</span>
                <span className="font-semibold underline">{letter.subject}</span>
              </div>
            </div>

            {/* Kolom Kanan: Tanggal & Kepada Yth */}
            <div className="col-span-5 pl-2 space-y-1">
              <div className="text-left font-normal pb-3">
                {letterDate}
              </div>
              <div className="leading-snug">
                <div>Kepada</div>
                <div className="font-bold">Yth. {letter.recipient_name}</div>
                <div>{letter.recipient_organization || schoolName}</div>
                <div>di</div>
                <div className="pl-4">
                  {letter.recipient_address || 'Jakarta'}
                </div>
              </div>
            </div>
          </div>

          {/* ISI SURAT DINAS (BODY CONTENT DENGAN TATA LETAK INDENTASI PRESISI) */}
          <div className="mt-8 text-xs sm:text-[13px] leading-relaxed text-justify space-y-4">
            <div className="indent-12 leading-relaxed whitespace-pre-line">
              {letter.content}
            </div>
          </div>
        </div>

        {/* BLOK TANDA TANGAN & STEMPEL (KANAN BAWAH) & TEMBUSAN (KIRI BAWAH) */}
        <div className="mt-12 pt-4">
          <div className="flex justify-end">
            <div className="w-72 text-left relative">
              <p className="text-xs sm:text-[13px] leading-tight">
                {signatoryTitle}
              </p>

              {/* Tanda Tangan & Stempel Resmi */}
              <div className="relative h-28 my-1 flex items-center">
                {/* Stempel Dinas Basah Ungu/Biru (Cap Bulat Resmi Kemdikbud / DKI) */}
                <div className="absolute left-0 top-0 w-28 h-28 rounded-full border-[2.5px] border-[#2D398F]/80 flex flex-col items-center justify-between p-2 select-none pointer-events-none transform -rotate-12 bg-transparent text-[#2D398F]">
                  <div className="text-[7.5px] font-extrabold uppercase tracking-tight text-center leading-none mt-1">
                    PEMERINTAH PROVINSI
                    <br />
                    DKI JAKARTA
                  </div>
                  <div className="w-full border-t border-[#2D398F]/60 my-0.5" />
                  <div className="text-[7px] font-black uppercase text-center leading-none tracking-tighter">
                    DINAS PENDIDIKAN
                    <br />
                    <span className="text-[6.5px] font-bold">SMKN 46</span>
                  </div>
                  <div className="w-full border-t border-[#2D398F]/60 my-0.5" />
                  <div className="text-[6.5px] font-extrabold uppercase text-center leading-none mb-1">
                    JAKARTA TIMUR
                  </div>
                </div>

                {/* Tanda Tangan Tinta Biru (Signature Stroke) */}
                <div className="absolute left-10 top-2 w-44 h-24 select-none pointer-events-none text-[#1E3A8A]">
                  <svg viewBox="0 0 200 100" className="w-full h-full stroke-current fill-none stroke-[2.2]">
                    <path d="M 20,65 Q 40,15 55,45 T 75,50 Q 85,20 95,60 T 115,40 Q 130,10 145,55 T 165,45 Q 175,70 185,50" />
                    <path d="M 45,75 Q 100,60 170,72" strokeWidth="1.8" />
                    <path d="M 60,35 Q 70,10 80,45" strokeWidth="1.5" />
                  </svg>
                </div>
              </div>

              {/* Nama Kepala Sekolah & NIP */}
              <p className="text-xs sm:text-[13px] font-bold underline leading-tight uppercase">
                {settings.principal_name}
              </p>
              <p className="text-xs sm:text-[12px] font-mono leading-tight mt-0.5">
                NIP: {settings.principal_nip}
              </p>
            </div>
          </div>

          {/* TEMBUSAN SURAT DINAS (KIRI BAWAH) */}
          {defaultTembusan.length > 0 && (
            <div className="mt-8 text-[11px] sm:text-xs text-black border-t border-slate-200/60 pt-3">
              <span className="font-semibold block mb-0.5">Tembusan:</span>
              <ol className="list-decimal list-inside space-y-0.5 pl-1">
                {defaultTembusan.map((t, idx) => (
                  <li key={idx} className="leading-snug">{t}</li>
                ))}
              </ol>
            </div>
          )}
        </div>
      </div>

      {/* ============================================================ */}
      {/* HALAMAN 2 : LAMPIRAN SURAT UNDANGAN & JADWAL KEGIATAN        */}
      {/* ============================================================ */}
      {hasAttachment && showAttachmentPage && (
        <div className="bg-white p-8 sm:p-12 shadow-lg border border-slate-300 rounded-sm print:shadow-none print:border-none print:p-0 min-h-[1100px] flex flex-col justify-between print:break-before-page">
          <div>
            {/* Header Lampiran Kanan Atas */}
            <div className="flex justify-end text-xs sm:text-[12px] leading-relaxed mb-8">
              <div className="w-80 space-y-1">
                <div className="flex">
                  <span className="w-20 shrink-0 font-normal">Lampiran</span>
                  <span className="w-3 shrink-0">:</span>
                  <span className="font-medium">
                    Surat Undangan {schoolName.replace('SEKOLAH MENENGAH KEJURUAN NEGERI', 'SMK Negeri')}
                  </span>
                </div>
                <div className="flex">
                  <span className="w-20 shrink-0 font-normal">Nomor</span>
                  <span className="w-3 shrink-0">:</span>
                  <span className="font-mono">{refNumber}</span>
                </div>
                <div className="flex">
                  <span className="w-20 shrink-0 font-normal">Tanggal</span>
                  <span className="w-3 shrink-0">:</span>
                  <span>{letterDate}</span>
                </div>
              </div>
            </div>

            {/* Judul Lampiran Tengah */}
            <div className="text-center my-6 space-y-1">
              <h2 className="text-xs sm:text-sm font-bold uppercase tracking-wide">
                {letter.attachment_title || 'Jadwal Undangan'}
              </h2>
              <p className="text-xs sm:text-[13px] font-bold max-w-lg mx-auto leading-snug">
                Rapat Pertemuan Orang Tua/Wali Murid Kegiatan Program Sekolah dan
                Wawancara Verifikasi Penilaian Kelayakan Calon Penerima Kartu Jakarta Pintar (KJP)
              </p>
            </div>

            {/* Tabel Jadwal Sesuai Standar Halaman 2 PDF */}
            <div className="mt-6 overflow-x-auto">
              <table className="w-full border-collapse border border-black text-xs sm:text-[12px]">
                <thead>
                  <tr className="bg-slate-50/50">
                    <th className="border border-black py-2 px-3 w-12 text-center font-bold">No.</th>
                    <th className="border border-black py-2 px-4 text-center font-bold">Kegiatan</th>
                    <th className="border border-black py-2 px-4 text-center font-bold">Kelas</th>
                    <th className="border border-black py-2 px-4 text-center font-bold">Waktu</th>
                  </tr>
                </thead>
                <tbody>
                  {scheduleData.map((item, idx) => (
                    <tr key={idx}>
                      {idx === 0 && (
                        <>
                          <td rowSpan={3} className="border border-black py-2.5 px-3 text-center align-top font-medium">1.</td>
                          <td rowSpan={3} className="border border-black py-2.5 px-4 align-top font-medium">Kegiatan Program Sekolah</td>
                        </>
                      )}
                      {idx === 3 && (
                        <>
                          <td rowSpan={3} className="border border-black py-2.5 px-3 text-center align-top font-medium">2.</td>
                          <td rowSpan={3} className="border border-black py-2.5 px-4 align-top font-medium">Wawancara Verifikasi KJP</td>
                        </>
                      )}
                      <td className="border border-black py-2 px-4">{item.kelas}</td>
                      <td className="border border-black py-2 px-4 text-center font-mono">{item.waktu}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Tanda Tangan Lampiran Kanan Bawah */}
          <div className="mt-12 flex justify-end">
            <div className="w-72 text-left relative">
              <p className="text-xs sm:text-[13px] leading-tight">
                Jakarta, {letterDate}
              </p>
              <p className="text-xs sm:text-[13px] leading-tight">
                {signatoryTitle}
              </p>

              {/* Stempel & Signature pada lampiran */}
              <div className="relative h-24 my-1 flex items-center">
                <div className="absolute left-0 top-0 w-24 h-24 rounded-full border-[2px] border-[#2D398F]/80 flex flex-col items-center justify-between p-2 select-none pointer-events-none transform -rotate-12 bg-transparent text-[#2D398F]">
                  <div className="text-[7px] font-extrabold uppercase tracking-tight text-center leading-none mt-1">
                    PEMERINTAH PROVINSI DKI
                  </div>
                  <div className="text-[6.5px] font-black uppercase text-center leading-none">
                    SMKN 46 JAKARTA
                  </div>
                  <div className="text-[6px] font-extrabold uppercase text-center leading-none mb-1">
                    JAKARTA TIMUR
                  </div>
                </div>

                <div className="absolute left-8 top-1 w-36 h-20 select-none pointer-events-none text-[#1E3A8A]">
                  <svg viewBox="0 0 200 100" className="w-full h-full stroke-current fill-none stroke-[2]">
                    <path d="M 20,65 Q 40,15 55,45 T 75,50 Q 85,20 95,60 T 115,40 Q 130,10 145,55 T 165,45" />
                    <path d="M 45,75 Q 100,60 170,72" strokeWidth="1.6" />
                  </svg>
                </div>
              </div>

              <p className="text-xs sm:text-[13px] font-bold underline leading-tight uppercase">
                {settings.principal_name}
              </p>
              <p className="text-xs sm:text-[12px] font-mono leading-tight mt-0.5">
                NIP: {settings.principal_nip}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
