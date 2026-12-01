import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { IncomingLetter, OutgoingLetter, SchoolSettings, Disposition, ArchiveRecord } from '../types';
import { formatDateIndo } from './formatters';
import { JAYA_RAYA_LOGO_BASE64 } from '../assets/images/logo_jayaRaya_base64';

// Sanitize string against spreadsheet formula injection (CWE-1236)
function sanitizeExcelCell(val: any): any {
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (trimmed.startsWith('=') || trimmed.startsWith('+') || trimmed.startsWith('-') || trimmed.startsWith('@')) {
      return `'${val}`;
    }
  }
  return val;
}

export function exportIncomingLettersToExcel(letters: IncomingLetter[], schoolName: string) {
  const data = letters.map((l, index) => ({
    'No': index + 1,
    'No Agenda': sanitizeExcelCell(l.agenda_number),
    'Nomor Surat Pengirim': sanitizeExcelCell(l.letter_number),
    'Tanggal Surat': formatDateIndo(l.letter_date),
    'Tanggal Diterima': formatDateIndo(l.received_date),
    'Pengirim / Instansi': sanitizeExcelCell(`${l.sender_name} ${l.sender_organization ? `(${l.sender_organization})` : ''}`),
    'Perihal': sanitizeExcelCell(l.subject),
    'Tingkat Urgensi': l.urgency.toUpperCase(),
    'Status Tindak Lanjut': sanitizeExcelCell(l.status.replace(/_/g, ' ').toUpperCase())
  }));

  const worksheet = XLSX.utils.json_to_sheet(data);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Surat Masuk');

  const fileName = `SIMAS_Rekap_Surat_Masuk_${new Date().toISOString().split('T')[0]}.xlsx`;
  XLSX.writeFile(workbook, fileName);
}

export function exportOutgoingLettersToExcel(letters: OutgoingLetter[], schoolName: string) {
  const data = letters.map((l, index) => ({
    'No': index + 1,
    'No Surat Resmi': sanitizeExcelCell(l.reference_number || '-'),
    'No Draft': sanitizeExcelCell(l.draft_number),
    'Tanggal Pembuatan': formatDateIndo(l.creation_date),
    'Tanggal Diterbitkan': l.issued_date ? formatDateIndo(l.issued_date) : '-',
    'Penerima / Tujuan': sanitizeExcelCell(l.recipient_name),
    'Perihal': sanitizeExcelCell(l.subject),
    'Status': sanitizeExcelCell(l.status.replace(/_/g, ' ').toUpperCase())
  }));

  const worksheet = XLSX.utils.json_to_sheet(data);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Surat Keluar');

  const fileName = `SIMAS_Rekap_Surat_Keluar_${new Date().toISOString().split('T')[0]}.xlsx`;
  XLSX.writeFile(workbook, fileName);
}

export function exportIncomingLettersToPDF(letters: IncomingLetter[], settings: SchoolSettings) {
  const doc = new jsPDF({ orientation: 'landscape', format: 'a4' });

  // Header Kop
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(settings.school_name.toUpperCase(), 148, 16, { align: 'center' });
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(`${settings.address}, ${settings.city}`, 148, 22, { align: 'center' });
  doc.text(`Telp: ${settings.phone} | Email: ${settings.email}`, 148, 27, { align: 'center' });

  // Divider line
  doc.setLineWidth(0.8);
  doc.line(14, 30, 282, 30);
  doc.setLineWidth(0.2);
  doc.line(14, 31, 282, 31);

  // Title
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('BUKU AGENDA SURAT MASUK SEKOLAH', 148, 38, { align: 'center' });
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text(`Dicetak pada: ${formatDateIndo(new Date().toISOString())}`, 148, 43, { align: 'center' });

  const rows = letters.map((l, i) => [
    i + 1,
    l.agenda_number,
    l.letter_number,
    formatDateIndo(l.received_date),
    l.sender_name,
    l.subject,
    l.urgency.toUpperCase(),
    l.status.replace(/_/g, ' ')
  ]);

  autoTable(doc, {
    startY: 48,
    head: [['No', 'No Agenda', 'No Surat Asal', 'Tgl Terima', 'Pengirim', 'Perihal', 'Urgensi', 'Status']],
    body: rows,
    styles: { fontSize: 8, cellPadding: 2 },
    headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255] },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    theme: 'grid'
  });

  const finalY = (doc as any).lastAutoTable?.finalY || 150;
  if (finalY + 35 < 190) {
    doc.setFontSize(9);
    doc.text(`${settings.city}, ${formatDateIndo(new Date().toISOString())}`, 220, finalY + 12);
    doc.text('Kepala Sekolah,', 220, finalY + 17);
    doc.setFont('helvetica', 'bold');
    doc.text(settings.principal_name, 220, finalY + 32);
    doc.setFont('helvetica', 'normal');
    doc.text(`NIP. ${settings.principal_nip}`, 220, finalY + 37);
  }

  doc.save(`SIMAS_Buku_Agenda_Surat_Masuk_${new Date().toISOString().split('T')[0]}.pdf`);
}

export function exportOutgoingLettersToPDF(letters: OutgoingLetter[], settings: SchoolSettings) {
  const doc = new jsPDF({ orientation: 'landscape', format: 'a4' });

  // Header Kop
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(settings.school_name.toUpperCase(), 148, 16, { align: 'center' });
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(`${settings.address}, ${settings.city}`, 148, 22, { align: 'center' });
  doc.text(`Telp: ${settings.phone} | Email: ${settings.email}`, 148, 27, { align: 'center' });

  // Divider line
  doc.setLineWidth(0.8);
  doc.line(14, 30, 282, 30);
  doc.setLineWidth(0.2);
  doc.line(14, 31, 282, 31);

  // Title
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('BUKU AGENDA SURAT KELUAR SEKOLAH', 148, 38, { align: 'center' });
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text(`Dicetak pada: ${formatDateIndo(new Date().toISOString())}`, 148, 43, { align: 'center' });

  const rows = letters.map((l, i) => [
    i + 1,
    l.reference_number || l.draft_number,
    l.issued_date ? formatDateIndo(l.issued_date) : formatDateIndo(l.creation_date),
    l.recipient_name,
    l.subject,
    l.status.replace(/_/g, ' ')
  ]);

  autoTable(doc, {
    startY: 48,
    head: [['No', 'Nomor Surat Resmi / Draft', 'Tanggal', 'Tujuan / Penerima', 'Perihal', 'Status Persetujuan']],
    body: rows,
    styles: { fontSize: 8, cellPadding: 2 },
    headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255] },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    theme: 'grid'
  });

  const finalY = (doc as any).lastAutoTable?.finalY || 150;
  if (finalY + 35 < 190) {
    doc.setFontSize(9);
    doc.text(`${settings.city}, ${formatDateIndo(new Date().toISOString())}`, 220, finalY + 12);
    doc.text('Kepala Sekolah,', 220, finalY + 17);
    doc.setFont('helvetica', 'bold');
    doc.text(settings.principal_name, 220, finalY + 32);
    doc.setFont('helvetica', 'normal');
    doc.text(`NIP. ${settings.principal_nip}`, 220, finalY + 37);
  }

  doc.save(`SIMAS_Buku_Agenda_Surat_Keluar_${new Date().toISOString().split('T')[0]}.pdf`);
}

export function exportDispositionSlipToPDF(disposition: Disposition, settings: SchoolSettings) {
  const doc = new jsPDF({ orientation: 'portrait', format: 'a4' });

  // Border frame
  doc.setLineWidth(0.6);
  doc.rect(12, 12, 186, 273);

  // Header Kop
  try {
    doc.addImage(JAYA_RAYA_LOGO_BASE64, 'PNG', 16, 14, 20, 27);
  } catch (e) {
    console.error('Logo render error:', e);
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('PEMERINTAH PROVINSI DAERAH KHUSUS IBUKOTA JAKARTA', 110, 18, { align: 'center' });
  doc.text('DINAS PENDIDIKAN', 110, 23, { align: 'center' });
  doc.setFontSize(11);
  doc.text(settings.school_name.toUpperCase(), 110, 29, { align: 'center' });
  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'normal');
  doc.text(`${settings.address}, ${settings.city} ${settings.postal_code}`, 110, 34, { align: 'center' });
  doc.text(`Telp: ${settings.phone} | Email: ${settings.email}`, 110, 38, { align: 'center' });

  // Double divider
  doc.setLineWidth(0.8);
  doc.line(16, 42, 194, 42);
  doc.setLineWidth(0.2);
  doc.line(16, 43.5, 194, 43.5);

  // Title
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('LEMBAR DISPOSISI RESMI KEPALA SEKOLAH', 105, 52, { align: 'center' });

  const inc = disposition.incoming_letter;
  const recipientsNames = (disposition.recipients || [])
    .map(r => r.user?.full_name || r.recipient_role)
    .join(', ');

  autoTable(doc, {
    startY: 57,
    margin: { left: 16, right: 16 },
    head: [],
    body: [
      ['Surat Dari', inc?.sender_name || '-', 'Diterima Tanggal', inc?.received_date ? formatDateIndo(inc.received_date) : '-'],
      ['No. Surat Asal', inc?.letter_number || '-', 'No. Agenda', inc?.agenda_number || '-'],
      ['Tgl. Surat Asal', inc?.letter_date ? formatDateIndo(inc.letter_date) : '-', 'Sifat / Urgensi', (disposition.priority || inc?.urgency || 'Biasa').toUpperCase()],
      ['Perihal Surat', { content: inc?.subject || '-', colSpan: 3 }],
      ['Diteruskan Kpd.', { content: recipientsNames || 'Semua Staf', colSpan: 3 }],
      ['Batas Waktu', { content: disposition.deadline ? formatDateIndo(disposition.deadline) : 'Segera / Secepatnya', colSpan: 3 }],
      ['Instruksi Pimpinan', { content: disposition.instruction, colSpan: 3, styles: { minCellHeight: 28, fontStyle: 'bold' } }]
    ],
    theme: 'grid',
    styles: { fontSize: 8.5, cellPadding: 3, textColor: [30, 41, 59] },
    columnStyles: {
      0: { fontStyle: 'bold', cellWidth: 32, fillColor: [248, 250, 252] },
      1: { cellWidth: 56 },
      2: { fontStyle: 'bold', cellWidth: 32, fillColor: [248, 250, 252] },
      3: { cellWidth: 58 }
    }
  });

  const finalY = (doc as any).lastAutoTable?.finalY || 160;

  // Signatures
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text(`${settings.city}, ${formatDateIndo(new Date().toISOString())}`, 145, finalY + 15);
  doc.text('Kepala Sekolah,', 145, finalY + 20);

  // Digital verification stamp
  doc.setDrawColor(5, 150, 105);
  doc.setFillColor(236, 253, 245);
  doc.roundedRect(135, finalY + 23, 58, 14, 2, 2, 'FD');
  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(5, 150, 105);
  doc.text('TANDA TANGAN DIGITAL TERVERIFIKASI', 164, finalY + 29, { align: 'center' });
  doc.setFontSize(6.5);
  doc.setFont('helvetica', 'normal');
  doc.text(`SIMAS-${disposition.id.slice(0, 8).toUpperCase()}`, 164, finalY + 34, { align: 'center' });

  doc.setTextColor(30, 41, 59);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.text(settings.principal_name, 145, finalY + 45);
  doc.setFont('helvetica', 'normal');
  doc.text(`NIP. ${settings.principal_nip}`, 145, finalY + 50);

  const safeNum = (inc?.agenda_number || disposition.id).replace(/\//g, '_');
  doc.save(`Lembar_Disposisi_${safeNum}.pdf`);
}

export function exportOfficialLetterToPDF(letter: OutgoingLetter, settings: SchoolSettings) {
  const doc = new jsPDF({ orientation: 'portrait', format: 'a4' });

  const governingBody = settings.governing_body || 'PEMERINTAH PROVINSI DAERAH KHUSUS IBUKOTA JAKARTA';
  const department = settings.department || 'DINAS PENDIDIKAN';
  const schoolName = settings.school_name || 'SEKOLAH MENENGAH KEJURUAN NEGERI 46 JAKARTA';
  const postalCode = settings.postal_code || '13410';
  const shortSchoolName = schoolName.replace('SEKOLAH MENENGAH KEJURUAN NEGERI', 'SMK Negeri');
  const signatoryTitle = letter.signatory_title || `Kepala ${shortSchoolName}`;
  const dateStr = formatDateIndo(letter.issued_date || letter.creation_date || new Date().toISOString());
  const refNum = letter.reference_number || `${letter.draft_number || 'DRAFT-2026-0046'} (Draft)`;
  const urgency = letter.urgency || 'Penting';
  const enclosure = letter.enclosure || (letter.has_attachment_page ? '1 (Satu) Lembar' : '-');

  // ==========================================
  // HALAMAN 1: NASKAH SURAT RESMI
  // ==========================================

  // Logo Jaya Raya
  try {
    doc.addImage(JAYA_RAYA_LOGO_BASE64, 'PNG', 18, 14, 21, 28);
  } catch (e) {
    console.error('Logo render error:', e);
  }

  // Kop Surat Text (Centered)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text(governingBody, 110, 17, { align: 'center' });
  doc.setFontSize(9.5);
  doc.text(department, 110, 22, { align: 'center' });

  doc.setFontSize(11.5);
  doc.text(schoolName, 110, 28, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.text(settings.address || 'Jl. B7. Cipinang Pulo, Cipinang Besar Utara, Jatinegara, Jakarta Timur', 110, 33, { align: 'center' });
  doc.text(`NPSN: ${settings.npsn || '20103785'} Telp/Fax ${settings.phone || '(021) 8195127'} E-mail: ${settings.email || 'smkn46jakarta@gmail.com'}`, 110, 37, { align: 'center' });
  doc.text(`Website: ${settings.website || 'http://smkn46jakarta.sch.id'}`, 110, 41, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('J A K A R T A', 110, 46, { align: 'center' });

  // Double divider rules (thick top rule, thin bottom rule)
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.8);
  doc.line(18, 49, 192, 49);
  doc.setLineWidth(0.2);
  doc.line(18, 50.5, 192, 50.5);

  // Kode Pos right below the line
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.text(`Kode Pos : ${postalCode}`, 192, 54.5, { align: 'right' });

  // Metadata Left: Nomor, Sifat, Lampiran, Perihal
  const metaY = 60;
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.text('Nomor', 18, metaY);
  doc.text(`:  ${refNum}`, 38, metaY);

  doc.text('Sifat', 18, metaY + 4.5);
  doc.text(`:  ${urgency}`, 38, metaY + 4.5);

  doc.text('Lampiran', 18, metaY + 9);
  doc.text(`:  ${enclosure}`, 38, metaY + 9);

  doc.text('Perihal', 18, metaY + 13.5);
  doc.setFont('helvetica', 'bold');
  doc.text(`:  ${letter.subject}`, 38, metaY + 13.5);

  // Metadata Right: Tanggal & Kepada Yth
  doc.setFont('helvetica', 'normal');
  doc.text(dateStr, 125, metaY);

  doc.text('Kepada', 125, metaY + 8);
  doc.setFont('helvetica', 'bold');
  doc.text(`Yth. ${letter.recipient_name}`, 125, metaY + 12.5);
  doc.setFont('helvetica', 'normal');
  doc.text(letter.recipient_organization || shortSchoolName, 125, metaY + 17);
  doc.text('di', 125, metaY + 21.5);
  doc.text(letter.recipient_address || 'Jakarta', 132, metaY + 26);

  // Body content
  let curY = metaY + 36;
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');

  const paragraphs = letter.content.split('\n');
  paragraphs.forEach(para => {
    if (!para.trim()) {
      curY += 3;
      return;
    }
    const splitLines = doc.splitTextToSize(para, 172);
    // Indent first line of standard narrative paragraphs
    const isSpecialLine = para.startsWith('hari/tanggal') || para.startsWith('waktu') || para.startsWith('tempat') || para.startsWith('agenda') || para.startsWith('1.') || para.startsWith('2.');
    const xPos = isSpecialLine ? 24 : 18;
    doc.text(splitLines, xPos, curY);
    curY += splitLines.length * 4.2 + 2;
  });

  // Ensure room for signatures
  if (curY > 215) {
    doc.addPage();
    curY = 30;
  } else {
    curY = Math.max(curY + 8, 205);
  }

  // Signature Block (Right Aligned)
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.text(signatoryTitle, 135, curY);

  // Stamp circle (blue ink)
  doc.setDrawColor(45, 57, 143);
  doc.setLineWidth(0.6);
  doc.circle(145, curY + 14, 11);
  doc.circle(145, curY + 14, 10);
  doc.setTextColor(45, 57, 143);
  doc.setFontSize(4.5);
  doc.setFont('helvetica', 'bold');
  doc.text('PEMERINTAH PROVINSI', 145, curY + 9.5, { align: 'center' });
  doc.text('DKI JAKARTA', 145, curY + 11.5, { align: 'center' });
  doc.text('DINAS PENDIDIKAN', 145, curY + 14.5, { align: 'center' });
  doc.text('SMKN 46 JAKARTA', 145, curY + 17, { align: 'center' });
  doc.setTextColor(0, 0, 0);

  // Signature stroke representation
  doc.setDrawColor(30, 58, 138);
  doc.setLineWidth(0.7);
  doc.lines([[10, -5], [15, 8], [25, -6], [32, 4]], 140, curY + 16);

  // Principal Name & NIP
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text(settings.principal_name, 135, curY + 28);
  doc.setLineWidth(0.3);
  doc.line(135, curY + 28.5, 135 + doc.getTextWidth(settings.principal_name), curY + 28.5);
  doc.setFont('helvetica', 'normal');
  doc.text(`NIP. ${settings.principal_nip}`, 135, curY + 32.5);

  // Tembusan Block (Bottom-Left)
  const tembusanList = letter.tembusan && letter.tembusan.length > 0
    ? letter.tembusan
    : [
        'Kepala Suku Dinas Pendidikan Wilayah 1 Kota Administrasi Jakarta Timur',
        'Plt. Kepala Satuan Pelaksana Pendidikan Kecamatan Jatinegara'
      ];

  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'bold');
  doc.text('Tembusan:', 18, 258);
  doc.setFont('helvetica', 'normal');
  tembusanList.forEach((t, i) => {
    doc.text(`${i + 1}. ${t}`, 18, 262 + i * 3.8);
  });

  // ==========================================
  // HALAMAN 2: LAMPIRAN JADWAL KEGIATAN
  // ==========================================
  const hasAttachment = letter.has_attachment_page !== false && (enclosure !== '-' || letter.attachment_title);

  if (hasAttachment) {
    doc.addPage();

    // Top Right Lampiran Header
    doc.setFontSize(8);
    doc.setFont('helvetica', 'normal');
    doc.text('Lampiran', 125, 20);
    doc.text(`: Surat Undangan`, 142, 20);
    doc.text(shortSchoolName, 144, 24);

    doc.text('Nomor', 125, 28);
    doc.text(`: ${refNum}`, 142, 28);

    doc.text('Tanggal', 125, 32);
    doc.text(`: ${dateStr}`, 142, 32);

    // Centered Title
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text(letter.attachment_title || 'Jadwal Undangan', 105, 45, { align: 'center' });
    doc.setFontSize(9);
    const subTitle1 = 'Rapat Pertemuan Orang Tua/Wali Murid Kegiatan Program Sekolah dan';
    const subTitle2 = 'Wawancara Verifikasi Penilaian Kelayakan Calon Penerima';
    const subTitle3 = 'Kartu Jakarta Pintar (KJP)';
    doc.text(subTitle1, 105, 50, { align: 'center' });
    doc.text(subTitle2, 105, 54.5, { align: 'center' });
    doc.text(subTitle3, 105, 59, { align: 'center' });

    // Table of Jadwal
    autoTable(doc, {
      startY: 65,
      margin: { left: 18, right: 18 },
      head: [
        [
          { content: 'No.', styles: { halign: 'center', fontStyle: 'bold' } },
          { content: 'Kegiatan', styles: { halign: 'center', fontStyle: 'bold' } },
          { content: 'Kelas', styles: { halign: 'center', fontStyle: 'bold' } },
          { content: 'Waktu', styles: { halign: 'center', fontStyle: 'bold' } }
        ]
      ],
      body: [
        [
          { content: '1.', rowSpan: 3, styles: { halign: 'center', valign: 'middle' } },
          { content: 'Kegiatan Program Sekolah', rowSpan: 3, styles: { valign: 'middle' } },
          '1. Kelas X',
          { content: '07.00 s.d. 09.00 WIB', styles: { halign: 'center' } }
        ],
        ['2. Kelas XII', { content: '09.30 s.d. 11.30 WIB', styles: { halign: 'center' } }],
        ['3. Kelas XI', { content: '13.30 s.d. 15.00 WIB', styles: { halign: 'center' } }],
        [
          { content: '2.', rowSpan: 3, styles: { halign: 'center', valign: 'middle' } },
          { content: 'Wawancara Verifikasi KJP', rowSpan: 3, styles: { valign: 'middle' } },
          '1. Kelas X',
          { content: '09.00 s.d. 10.30 WIB', styles: { halign: 'center' } }
        ],
        ['2. Kelas XII', { content: '11.30 s.d. 12.30 WIB', styles: { halign: 'center' } }],
        ['3. Kelas XI', { content: '12.30 s.d. 13.30 WIB', styles: { halign: 'center' } }]
      ],
      theme: 'grid',
      styles: {
        fontSize: 8,
        cellPadding: 3,
        textColor: [0, 0, 0],
        lineColor: [0, 0, 0],
        lineWidth: 0.2
      },
      headStyles: {
        fillColor: [255, 255, 255],
        textColor: [0, 0, 0],
        fontStyle: 'bold'
      },
      columnStyles: {
        0: { cellWidth: 14 },
        1: { cellWidth: 65 },
        2: { cellWidth: 42 },
        3: { cellWidth: 53 }
      }
    });

    const finalY = (doc as any).lastAutoTable?.finalY || 135;

    // Page 2 Signature Block
    const signY2 = finalY + 12;
    doc.setFontSize(8.5);
    doc.setFont('helvetica', 'normal');
    doc.text(`Jakarta, ${dateStr}`, 135, signY2);
    doc.text(signatoryTitle, 135, signY2 + 4.5);

    // Stamp & signature representation
    doc.setDrawColor(45, 57, 143);
    doc.setLineWidth(0.5);
    doc.circle(145, signY2 + 16, 10);
    doc.circle(145, signY2 + 16, 9.2);

    doc.setDrawColor(30, 58, 138);
    doc.setLineWidth(0.6);
    doc.lines([[8, -4], [12, 6], [20, -5], [26, 3]], 140, signY2 + 18);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text(settings.principal_name, 135, signY2 + 28);
    doc.setLineWidth(0.3);
    doc.line(135, signY2 + 28.5, 135 + doc.getTextWidth(settings.principal_name), signY2 + 28.5);
    doc.setFont('helvetica', 'normal');
    doc.text(`NIP. ${settings.principal_nip}`, 135, signY2 + 32.5);
  }

  const safeFile = (letter.reference_number || letter.draft_number || 'surat_resmi').replace(/\//g, '_');
  doc.save(`Surat_Resmi_${safeFile}.pdf`);
}

export function downloadIncomingLetterFile(letter: IncomingLetter, settings: SchoolSettings) {
  // If letter has a real direct file attachment in public assets or authenticated uploads, trigger native browser download
  if (
    letter.file_path &&
    (letter.file_path.includes('/assets/aistudio/') ||
      letter.file_path.includes('/public/assets/') ||
      letter.file_path.startsWith('/api/v1/uploads/'))
  ) {
    const cleanUrl = letter.file_path.replace('/public', '');
    const link = document.createElement('a');
    link.href = cleanUrl;
    link.download = letter.file_name || `Surat_Masuk_${letter.agenda_number.replace(/\//g, '_')}.pdf`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    return;
  }

  // Generate official Digital Archive & Agenda Registration Document
  const doc = new jsPDF({ orientation: 'portrait', format: 'a4' });

  // Border
  doc.setLineWidth(0.5);
  doc.rect(14, 14, 182, 269);

  // Logo Jaya Raya
  try {
    doc.addImage(JAYA_RAYA_LOGO_BASE64, 'PNG', 18, 17, 20, 27);
  } catch (e) {}

  // Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('PEMERINTAH PROVINSI DAERAH KHUSUS IBUKOTA JAKARTA', 110, 21, { align: 'center' });
  doc.text('DINAS PENDIDIKAN', 110, 26, { align: 'center' });
  doc.setFontSize(11);
  doc.text(settings.school_name.toUpperCase(), 110, 32, { align: 'center' });
  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'normal');
  doc.text(`${settings.address}, ${settings.city} ${settings.postal_code}`, 110, 37, { align: 'center' });
  doc.text(`Telp: ${settings.phone} | Email: ${settings.email}`, 110, 41, { align: 'center' });

  // Divider
  doc.setLineWidth(0.8);
  doc.line(16, 45, 194, 45);
  doc.setLineWidth(0.2);
  doc.line(16, 46.5, 194, 46.5);

  // Title
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('LEMBAR BERKAS ARSIP SURAT MASUK RESMI', 105, 56, { align: 'center' });
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.text(`Nomor Registrasi Agenda: ${letter.agenda_number}`, 105, 61, { align: 'center' });

  autoTable(doc, {
    startY: 67,
    margin: { left: 18, right: 18 },
    head: [],
    body: [
      ['Nomor Agenda Sekolah', letter.agenda_number, 'Tanggal Terima', formatDateIndo(letter.received_date)],
      ['Nomor Surat Pengirim', letter.letter_number, 'Tanggal Surat Asal', formatDateIndo(letter.letter_date)],
      ['Instansi / Pengirim', { content: `${letter.sender_name} ${letter.sender_organization ? `(${letter.sender_organization})` : ''}`, colSpan: 3 }],
      ['Alamat Pengirim', { content: letter.sender_address || 'Tercatat dalam administrasi', colSpan: 3 }],
      ['Tingkat Urgensi', (letter.urgency || 'biasa').toUpperCase(), 'Status Surat', (letter.status || '').replace(/_/g, ' ').toUpperCase()],
      ['Perihal Surat', { content: letter.subject, colSpan: 3, styles: { fontStyle: 'bold' } }],
      ['Ringkasan Isi Pokok', { content: letter.summary || 'Surat kedinasan resmi telah terverifikasi dalam sistem tata persuratan sekolah.', colSpan: 3, styles: { minCellHeight: 25 } }],
      ['Catatan Arsip Fisik', { content: letter.internal_notes || 'Tersimpan dalam Ordner Arsip Berkas Sekolah', colSpan: 3 }]
    ],
    theme: 'grid',
    styles: { fontSize: 8.5, cellPadding: 3, textColor: [15, 23, 42] },
    columnStyles: {
      0: { fontStyle: 'bold', cellWidth: 42, fillColor: [248, 250, 252] },
      1: { cellWidth: 48 },
      2: { fontStyle: 'bold', cellWidth: 42, fillColor: [248, 250, 252] },
      3: { cellWidth: 44 }
    }
  });

  const finalY = (doc as any).lastAutoTable?.finalY || 160;

  // Stempel & Validasi Digital
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.text(`Jakarta, ${formatDateIndo(letter.received_date)}`, 135, finalY + 16);
  doc.text('Petugas Pengadministrasi Surat,', 135, finalY + 21);

  // Digital Stamp Box
  doc.setDrawColor(37, 99, 235);
  doc.setFillColor(239, 246, 255);
  doc.roundedRect(125, finalY + 25, 62, 14, 2, 2, 'FD');
  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(29, 78, 216);
  doc.text('TEREGISTRASI BUKU AGENDA DINAS', 156, finalY + 31, { align: 'center' });
  doc.setFontSize(6.5);
  doc.setFont('helvetica', 'normal');
  doc.text(`SIMAS-ID: ${letter.id.toUpperCase()}`, 156, finalY + 36, { align: 'center' });

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'bold');
  doc.text('Tata Usaha / Administrasi', 135, finalY + 48);

  const safeNum = letter.agenda_number.replace(/\//g, '_');
  doc.save(`Berkas_Surat_Masuk_${safeNum}.pdf`);
}

export function downloadArchiveRecord(record: ArchiveRecord, settings: SchoolSettings) {
  const doc = new jsPDF({ orientation: 'portrait', format: 'a4' });

  // Border
  doc.setLineWidth(0.5);
  doc.rect(14, 14, 182, 269);

  // Logo Jaya Raya
  try {
    doc.addImage(JAYA_RAYA_LOGO_BASE64, 'PNG', 18, 17, 20, 27);
  } catch (e) {}

  // Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('PEMERINTAH PROVINSI DAERAH KHUSUS IBUKOTA JAKARTA', 110, 21, { align: 'center' });
  doc.text('DINAS PENDIDIKAN', 110, 26, { align: 'center' });
  doc.setFontSize(11);
  doc.text(settings.school_name.toUpperCase(), 110, 32, { align: 'center' });
  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'normal');
  doc.text(`${settings.address}, ${settings.city} ${settings.postal_code}`, 110, 37, { align: 'center' });

  // Divider
  doc.setLineWidth(0.8);
  doc.line(16, 45, 194, 45);
  doc.setLineWidth(0.2);
  doc.line(16, 46.5, 194, 46.5);

  // Title
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('DOKUMEN ARSIP PERSURATAN RESMI SEKOLAH', 105, 56, { align: 'center' });
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.text(`Tipe Dokumen: Surat ${record.source_type === 'masuk' ? 'Masuk' : 'Keluar'} · Tahun Arsip ${record.year}`, 105, 61, { align: 'center' });

  autoTable(doc, {
    startY: 67,
    margin: { left: 18, right: 18 },
    head: [],
    body: [
      ['Nomor Agenda', record.agenda_number, 'Tahun Retensi', `${record.year} (Aktif)`],
      ['Nomor Berkas Resmi', { content: record.letter_number, colSpan: 3, styles: { fontStyle: 'bold' } }],
      ['Klasifikasi Naskah', record.type_name, 'Tanggal Surat', formatDateIndo(record.date)],
      ['Pihak Pengirim/Tujuan', { content: record.sender_or_recipient, colSpan: 3 }],
      ['Perihal Dokumen', { content: record.subject, colSpan: 3, styles: { fontStyle: 'bold' } }],
      ['Status Berkas', { content: record.status.toUpperCase(), colSpan: 3 }],
      ['Nama Berkas Digital', { content: record.file_name || 'arsip_digital_tervalidasi.pdf', colSpan: 3 }]
    ],
    theme: 'grid',
    styles: { fontSize: 8.5, cellPadding: 3.5, textColor: [15, 23, 42] },
    columnStyles: {
      0: { fontStyle: 'bold', cellWidth: 42, fillColor: [248, 250, 252] },
      1: { cellWidth: 48 },
      2: { fontStyle: 'bold', cellWidth: 42, fillColor: [248, 250, 252] },
      3: { cellWidth: 44 }
    }
  });

  const finalY = (doc as any).lastAutoTable?.finalY || 160;

  // Validation Block
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.text(`Jakarta, ${formatDateIndo(new Date().toISOString())}`, 135, finalY + 16);
  doc.text('Kepala Satuan Pelaksana / TU,', 135, finalY + 21);

  doc.setDrawColor(5, 150, 105);
  doc.setFillColor(236, 253, 245);
  doc.roundedRect(125, finalY + 25, 62, 14, 2, 2, 'FD');
  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(5, 150, 105);
  doc.text('ARSIP DIGITAL TERVERIFIKASI', 156, finalY + 31, { align: 'center' });
  doc.setFontSize(6.5);
  doc.setFont('helvetica', 'normal');
  doc.text(`RETENSI-${record.year}-SIMAS`, 156, finalY + 36, { align: 'center' });

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'bold');
  doc.text(settings.principal_name, 135, finalY + 48);
  doc.setFont('helvetica', 'normal');
  doc.text(`NIP. ${settings.principal_nip}`, 135, finalY + 52.5);

  const safeNum = (record.letter_number || record.id).replace(/[\/\s]/g, '_');
  doc.save(`Arsip_${record.source_type}_${safeNum}.pdf`);
}

export function exportOfficialLetterToWord(letter: OutgoingLetter, settings: SchoolSettings) {
  const governingBody = settings.governing_body || 'PEMERINTAH PROVINSI DAERAH KHUSUS IBUKOTA JAKARTA';
  const department = settings.department || 'DINAS PENDIDIKAN';
  const schoolName = settings.school_name || 'SEKOLAH MENENGAH KEJURUAN NEGERI 46 JAKARTA';
  const postalCode = settings.postal_code || '13410';
  const shortSchoolName = schoolName.replace('SEKOLAH MENENGAH KEJURUAN NEGERI', 'SMK Negeri');
  const signatoryTitle = letter.signatory_title || `Kepala ${shortSchoolName}`;
  const dateStr = formatDateIndo(letter.issued_date || letter.creation_date || new Date().toISOString());
  const refNum = letter.reference_number || `${letter.draft_number || 'DRAFT-2026-0046'} (Draft)`;
  const urgency = letter.urgency || 'Penting';
  const enclosure = letter.enclosure || (letter.has_attachment_page ? '1 (Satu) Lembar' : '-');

  const paragraphsHtml = (letter.content || '')
    .split('\n')
    .map(para => {
      const p = para.trim();
      if (!p) return '<p style="margin: 4pt 0;">&nbsp;</p>';
      const isSpecial = p.startsWith('hari/tanggal') || p.startsWith('waktu') || p.startsWith('tempat') || p.startsWith('agenda') || p.startsWith('1.') || p.startsWith('2.');
      return `<p style="margin: 5pt 0; text-align: justify; text-indent: ${isSpecial ? '0pt' : '28pt'}; font-size: 11pt; line-height: 1.4;">${p}</p>`;
    })
    .join('');

  const tembusanList = letter.tembusan && letter.tembusan.length > 0
    ? letter.tembusan
    : [
        'Kepala Suku Dinas Pendidikan Wilayah 1 Kota Administrasi Jakarta Timur',
        'Plt. Kepala Satuan Pelaksana Pendidikan Kecamatan Jatinegara'
      ];

  const tembusanHtml = tembusanList.map((t, i) => `<p style="margin: 2pt 0; font-size: 9.5pt;">${i + 1}. ${t}</p>`).join('');

  const hasAttachment = letter.has_attachment_page !== false && (enclosure !== '-' || letter.attachment_title);

  let attachmentHtml = '';
  if (hasAttachment) {
    const scheduleRows = (letter.attachment_schedule && letter.attachment_schedule.length > 0
      ? letter.attachment_schedule
      : [
          { no: 1, kegiatan: 'Kegiatan Program Sekolah', kelas: '1. Kelas X', waktu: '07.00 s.d. 09.00 WIB' },
          { no: 1, kegiatan: 'Kegiatan Program Sekolah', kelas: '2. Kelas XII', waktu: '09.30 s.d. 11.30 WIB' },
          { no: 1, kegiatan: 'Kegiatan Program Sekolah', kelas: '3. Kelas XI', waktu: '13.30 s.d. 15.00 WIB' },
          { no: 2, kegiatan: 'Wawancara Verifikasi KJP', kelas: '1. Kelas X', waktu: '09.00 s.d. 10.30 WIB' },
          { no: 2, kegiatan: 'Wawancara Verifikasi KJP', kelas: '2. Kelas XII', waktu: '11.30 s.d. 12.30 WIB' },
          { no: 2, kegiatan: 'Wawancara Verifikasi KJP', kelas: '3. Kelas XI', waktu: '12.30 s.d. 13.30 WIB' }
        ])
      .map(item => `
        <tr>
          <td style="border: 1px solid #000; text-align: center; padding: 6px;">${item.no}.</td>
          <td style="border: 1px solid #000; padding: 6px;">${item.kegiatan}</td>
          <td style="border: 1px solid #000; padding: 6px;">${item.kelas}</td>
          <td style="border: 1px solid #000; text-align: center; padding: 6px;">${item.waktu}</td>
        </tr>
      `).join('');

    attachmentHtml = `
      <br clear="all" style="page-break-before: always;" />
      <div style="font-family: 'Times New Roman', Times, serif;">
        <table style="width: 100%; border: none; margin-bottom: 20px;">
          <tr>
            <td style="width: 55%;"></td>
            <td style="width: 45%; font-size: 10pt;">
              <table style="width: 100%; border: none;">
                <tr><td style="width: 70px;">Lampiran</td><td>: Surat Undangan</td></tr>
                <tr><td></td><td>  ${shortSchoolName}</td></tr>
                <tr><td>Nomor</td><td>: ${refNum}</td></tr>
                <tr><td>Tanggal</td><td>: ${dateStr}</td></tr>
              </table>
            </td>
          </tr>
        </table>

        <div style="text-align: center; margin: 25px 0;">
          <h4 style="margin: 0; font-size: 11pt; font-weight: bold; text-decoration: underline;">
            ${letter.attachment_title || 'Jadwal Undangan'}
          </h4>
          <p style="margin: 4px 0; font-size: 10.5pt; font-weight: bold;">
            Rapat Pertemuan Orang Tua/Wali Murid Kegiatan Program Sekolah dan<br/>
            Wawancara Verifikasi Penilaian Kelayakan Calon Penerima<br/>
            Kartu Jakarta Pintar (KJP)
          </p>
        </div>

        <table style="width: 100%; border-collapse: collapse; margin-top: 15px; font-size: 10pt;">
          <thead>
            <tr style="background-color: #f2f2f2;">
              <th style="border: 1px solid #000; padding: 8px; width: 40px; text-align: center;">No.</th>
              <th style="border: 1px solid #000; padding: 8px; text-align: center;">Kegiatan</th>
              <th style="border: 1px solid #000; padding: 8px; text-align: center;">Kelas</th>
              <th style="border: 1px solid #000; padding: 8px; text-align: center;">Waktu</th>
            </tr>
          </thead>
          <tbody>
            ${scheduleRows}
          </tbody>
        </table>

        <table style="width: 100%; border: none; margin-top: 30px;">
          <tr>
            <td style="width: 55%;"></td>
            <td style="width: 45%; font-size: 11pt;">
              <p style="margin: 0;">Jakarta, ${dateStr}</p>
              <p style="margin: 4px 0 60px 0;">${signatoryTitle}</p>
              <p style="margin: 0; font-weight: bold; text-decoration: underline;">${settings.principal_name}</p>
              <p style="margin: 2px 0 0 0;">NIP. ${settings.principal_nip}</p>
            </td>
          </tr>
        </table>
      </div>
    `;
  }

  const wordHtml = `
    <!DOCTYPE html>
    <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
    <head>
      <meta charset="utf-8">
      <title>${letter.subject}</title>
      <style>
        @page {
          size: 21.0cm 29.7cm;
          margin: 2cm 2cm 2cm 2cm;
          mso-page-orientation: portrait;
        }
        body {
          font-family: 'Times New Roman', Times, serif;
          font-size: 11pt;
          line-height: 1.35;
          color: #000;
        }
        .header-table {
          width: 100%;
          border-collapse: collapse;
          margin-bottom: 2px;
        }
        .double-line {
          border-top: 3px solid #000;
          border-bottom: 1px solid #000;
          height: 3px;
          margin: 4px 0 2px 0;
        }
      </style>
    </head>
    <body>
      <!-- KOP SURAT RESMI -->
      <table class="header-table" style="border: none;">
        <tr>
          <td style="width: 90px; text-align: center; vertical-align: middle;">
            <img src="${JAYA_RAYA_LOGO_BASE64}" width="75" height="95" alt="Logo Jaya Raya" />
          </td>
          <td style="text-align: center; vertical-align: middle;">
            <div style="font-size: 11pt; font-weight: bold; letter-spacing: 0.5px;">${governingBody}</div>
            <div style="font-size: 11pt; font-weight: bold; letter-spacing: 0.5px;">${department}</div>
            <div style="font-size: 13pt; font-weight: bold; margin: 2px 0;">${schoolName}</div>
            <div style="font-size: 8.5pt;">${settings.address || 'Jl. B7. Cipinang Pulo, Cipinang Besar Utara, Jatinegara, Jakarta Timur'}</div>
            <div style="font-size: 8.5pt;">NPSN: ${settings.npsn || '20103785'} Telp/Fax ${settings.phone || '(021) 8195127'} E-mail: ${settings.email || 'smkn46jakarta@gmail.com'}</div>
            <div style="font-size: 8.5pt;">Website: ${settings.website || 'http://smkn46jakarta.sch.id'}</div>
            <div style="font-size: 9.5pt; font-weight: bold; letter-spacing: 2px; margin-top: 2px;">J A K A R T A</div>
          </td>
        </tr>
      </table>

      <div class="double-line"></div>
      <div style="text-align: right; font-size: 9pt; margin-bottom: 15px;">Kode Pos : ${postalCode}</div>

      <!-- METADATA & PENERIMA -->
      <table style="width: 100%; border: none; margin-bottom: 18px; font-size: 11pt;">
        <tr>
          <td style="width: 14%;">Nomor</td>
          <td style="width: 44%;">: ${refNum}</td>
          <td style="width: 42%; text-align: left;">${dateStr}</td>
        </tr>
        <tr>
          <td>Sifat</td>
          <td>: ${urgency}</td>
          <td>&nbsp;</td>
        </tr>
        <tr>
          <td>Lampiran</td>
          <td>: ${enclosure}</td>
          <td style="vertical-align: top;">Kepada</td>
        </tr>
        <tr>
          <td style="vertical-align: top; font-weight: bold;">Perihal</td>
          <td style="vertical-align: top; font-weight: bold;">: ${letter.subject}</td>
          <td style="vertical-align: top;">
            <div style="font-weight: bold;">Yth. ${letter.recipient_name}</div>
            <div>${letter.recipient_organization || shortSchoolName}</div>
            <div>di</div>
            <div style="margin-left: 14px;">${letter.recipient_address || 'Jakarta'}</div>
          </td>
        </tr>
      </table>

      <!-- ISI SURAT -->
      <div style="margin-top: 10px; margin-bottom: 25px;">
        ${paragraphsHtml}
      </div>

      <!-- TANDA TANGAN & TEMBUSAN -->
      <table style="width: 100%; border: none; margin-top: 20px;">
        <tr>
          <td style="width: 50%; vertical-align: top;">
            <div style="font-size: 10pt; font-weight: bold;">Tembusan:</div>
            ${tembusanHtml}
          </td>
          <td style="width: 50%; vertical-align: top; font-size: 11pt;">
            <p style="margin: 0;">${signatoryTitle}</p>
            <div style="height: 60px;"></div>
            <p style="margin: 0; font-weight: bold; text-decoration: underline;">${settings.principal_name}</p>
            <p style="margin: 2px 0 0 0;">NIP. ${settings.principal_nip}</p>
          </td>
        </tr>
      </table>

      <!-- HALAMAN 2 JADWAL KEGIATAN -->
      ${attachmentHtml}
    </body>
    </html>
  `;

  const blob = new Blob(['\ufeff', wordHtml], { type: 'application/msword' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const safeFile = (letter.reference_number || letter.draft_number || 'surat_resmi').replace(/\//g, '_');
  a.download = `Surat_Resmi_${safeFile}.doc`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportArchivesToExcel(archives: ArchiveRecord[], schoolName: string) {
  const data = archives.map((r, index) => ({
    'No': index + 1,
    'No Agenda': sanitizeExcelCell(r.agenda_number),
    'No Surat / Berkas': sanitizeExcelCell(r.letter_number),
    'Tipe': r.source_type === 'masuk' ? 'Surat Masuk' : 'Surat Keluar',
    'Klasifikasi': sanitizeExcelCell(r.type_name),
    'Tanggal Dokumen': formatDateIndo(r.date),
    'Pengirim / Tujuan': sanitizeExcelCell(r.sender_or_recipient),
    'Perihal': sanitizeExcelCell(r.subject),
    'Tahun Arsip': r.year,
    'Status Berkas': sanitizeExcelCell(r.status.toUpperCase()),
    'Nama File': sanitizeExcelCell(r.file_name || '-')
  }));

  const worksheet = XLSX.utils.json_to_sheet(data);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Arsip Digital');

  const fileName = `SIMAS_Rekap_Arsip_Digital_${new Date().toISOString().split('T')[0]}.xlsx`;
  XLSX.writeFile(workbook, fileName);
}

export function exportDispositionsToExcel(dispositions: Disposition[], schoolName: string) {
  const data = dispositions.map((d, index) => {
    const inc = d.incoming_letter;
    const recs = (d.recipients || []).map(r => r.user?.full_name || r.recipient_role).join(', ');
    return {
      'No': index + 1,
      'No Agenda Surat Masuk': sanitizeExcelCell(inc?.agenda_number || '-'),
      'No Surat Asal': sanitizeExcelCell(inc?.letter_number || '-'),
      'Pengirim': sanitizeExcelCell(inc?.sender_name || '-'),
      'Perihal': sanitizeExcelCell(inc?.subject || '-'),
      'Tingkat Urgensi': (d.priority || inc?.urgency || 'Biasa').toUpperCase(),
      'Tujuan Disposisi': sanitizeExcelCell(recs || 'Semua Staf'),
      'Tenggat Waktu': d.deadline ? formatDateIndo(d.deadline) : 'Segera',
      'Instruksi Pimpinan': sanitizeExcelCell(d.instruction),
      'Status': sanitizeExcelCell(d.status.replace(/_/g, ' ').toUpperCase())
    };
  });

  const worksheet = XLSX.utils.json_to_sheet(data);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Lembar Disposisi');

  const fileName = `SIMAS_Rekap_Disposisi_${new Date().toISOString().split('T')[0]}.xlsx`;
  XLSX.writeFile(workbook, fileName);
}
