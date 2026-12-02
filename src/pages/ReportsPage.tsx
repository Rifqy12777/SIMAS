import React, { useState, useEffect, useMemo } from 'react';
import { useToast } from '../context/ToastContext';
import {
  exportIncomingLettersToExcel,
  exportIncomingLettersToPDF,
  exportOutgoingLettersToExcel,
  exportOutgoingLettersToPDF,
  exportDispositionsToExcel
} from '../utils/exportUtils';
import { api } from '../services/api';
import {
  IncomingLetter,
  OutgoingLetter,
  Disposition,
  LetterType,
  SchoolSettings
} from '../types';
import { formatDateIndo } from '../utils/formatters';
import { StatCardSkeleton, TableSkeleton } from '../components/common/SkeletonLoaders';
import { EmptyState } from '../components/common/EmptyState';
import { HelperTooltip } from '../components/common/HelperTooltip';
import {
  BarChart3,
  Download,
  FileSpreadsheet,
  FileDown,
  ChevronDown,
  CheckCircle2,
  Clock,
  RotateCcw,
  FileText
} from 'lucide-react';

export const ReportsPage: React.FC = () => {
  const { success, error, info } = useToast();
  const [activeTab, setActiveTab] = useState<
    'rekap_masuk' | 'rekap_keluar' | 'jenis' | 'status' | 'disposisi' | 'persetujuan'
  >('rekap_masuk');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [exporting, setExporting] = useState(false);

  const [incomingLetters, setIncomingLetters] = useState<IncomingLetter[]>([]);
  const [outgoingLetters, setOutgoingLetters] = useState<OutgoingLetter[]>([]);
  const [dispositions, setDispositions] = useState<Disposition[]>([]);
  const [letterTypes, setLetterTypes] = useState<LetterType[]>([]);
  const [settings, setSettings] = useState<SchoolSettings | null>(null);
  const [loading, setLoading] = useState(true);

  const loadAllReportData = async () => {
    try {
      setLoading(true);
      const [inc, out, disp, types, setts] = await Promise.all([
        api.getIncomingLetters(),
        api.getOutgoingLetters(),
        api.getDispositions(),
        api.getLetterTypes(),
        api.getSchoolSettings()
      ]);
      setIncomingLetters(inc);
      setOutgoingLetters(out);
      setDispositions(disp);
      setLetterTypes(types);
      setSettings(setts);
    } catch (err: any) {
      console.error(err);
      error(err.message || 'Gagal memuat data laporan', 'Kesalahan Sistem');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAllReportData();
  }, []);

  const inDateRange = (dateStr?: string) => {
    if (!dateFrom && !dateTo) return true;
    if (!dateStr) return false;
    const d = dateStr.slice(0, 10);
    if (dateFrom && d < dateFrom) return false;
    if (dateTo && d > dateTo) return false;
    return true;
  };

  const filteredIncoming = useMemo(
    () => incomingLetters.filter(l => inDateRange(l.received_date || l.letter_date)),
    [incomingLetters, dateFrom, dateTo]
  );

  const filteredOutgoing = useMemo(
    () => outgoingLetters.filter(l => inDateRange(l.issued_date || l.creation_date)),
    [outgoingLetters, dateFrom, dateTo]
  );

  const filteredDispositions = useMemo(
    () => dispositions.filter(d => inDateRange(d.created_at || d.incoming_letter?.received_date)),
    [dispositions, dateFrom, dateTo]
  );

  const hasDateFilter = dateFrom !== '' || dateTo !== '';

  const resetDateFilter = () => {
    setDateFrom('');
    setDateTo('');
  };

  const totalIn = filteredIncoming.length;
  const totalOut = filteredOutgoing.length;
  const completedIn = filteredIncoming.filter(l => l.status === 'selesai' || l.status === 'diarsipkan').length;
  const completedOut = filteredOutgoing.filter(l => l.status === 'diterbitkan' || l.status === 'disetujui').length;
  const activeDisps = filteredDispositions.filter(d => d.status !== 'selesai').length;

  const handleExportExcel = async () => {
    try {
      setExporting(true);
      setShowExportMenu(false);
      const schoolName = settings?.school_name || 'SEKOLAH MENENGAH KEJURUAN NEGERI 46 JAKARTA';
      if (activeTab === 'rekap_keluar' || activeTab === 'persetujuan') {
        exportOutgoingLettersToExcel(filteredOutgoing, schoolName);
        success('Laporan rekap surat keluar (.xlsx) berhasil diunduh.', 'Ekspor Excel Selesai');
      } else if (activeTab === 'disposisi') {
        exportDispositionsToExcel(filteredDispositions, schoolName);
        success('Laporan rekap disposisi (.xlsx) berhasil diunduh.', 'Ekspor Excel Selesai');
      } else {
        exportIncomingLettersToExcel(filteredIncoming, schoolName);
        success('Laporan rekap surat masuk (.xlsx) berhasil diunduh.', 'Ekspor Excel Selesai');
      }
    } catch (err: any) {
      error(err.message || 'Gagal mengekspor laporan ke Excel.', 'Ekspor Gagal');
    } finally {
      setExporting(false);
    }
  };

  const handleExportPDF = async () => {
    try {
      setExporting(true);
      setShowExportMenu(false);
      if (!settings) throw new Error('Pengaturan sekolah belum dimuat');
      if (activeTab === 'disposisi') {
        info('Ekspor Rekap Disposisi tersedia dalam format Excel (.xlsx).', 'Format Ekspor');
        return;
      }
      if (activeTab === 'rekap_keluar' || activeTab === 'persetujuan') {
        exportOutgoingLettersToPDF(filteredOutgoing, settings);
        success('Buku agenda surat keluar resmi (.pdf) berhasil diunduh.', 'Ekspor PDF Selesai');
      } else {
        exportIncomingLettersToPDF(filteredIncoming, settings);
        success('Buku agenda surat masuk resmi (.pdf) berhasil diunduh.', 'Ekspor PDF Selesai');
      }
    } catch (err: any) {
      error(err.message || 'Gagal mengekspor laporan ke PDF.', 'Ekspor Gagal');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="p-4 sm:p-6 lg:p-7 max-w-[1600px] mx-auto space-y-6">
      {/* Top Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-text">
            Laporan Administrasi & Rekapitulasi Persuratan
          </h1>
          <div className="flex flex-wrap items-center gap-2 mt-1">
            <p className="text-xs sm:text-sm text-muted">
              Rekapitulasi berkala surat masuk, surat keluar, disposisi, dan evaluasi tata naskah dinas.
            </p>
            <HelperTooltip
              term="Buku Agenda"
              explanation="Catatan rekap resmi seluruh surat masuk dan surat keluar dalam periode tertentu untuk pelaporan administrasi sekolah."
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 bg-surface border border-border rounded-2xl sm:rounded-full px-3.5 sm:px-4 py-2 w-full sm:w-auto">
            <input
              type="date"
              value={dateFrom}
              onChange={e => setDateFrom(e.target.value)}
              aria-label="Tanggal mulai laporan"
              className="flex-1 min-w-[125px] sm:flex-none text-xs text-text font-semibold bg-transparent focus:outline-none"
            />
            <span className="text-xs text-muted">s/d</span>
            <input
              type="date"
              value={dateTo}
              onChange={e => setDateTo(e.target.value)}
              aria-label="Tanggal akhir laporan"
              className="flex-1 min-w-[125px] sm:flex-none text-xs text-text font-semibold bg-transparent focus:outline-none"
            />
          </div>

          {hasDateFilter && (
            <button
              type="button"
              onClick={resetDateFilter}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-surface border border-border hover:bg-surface-raised text-text text-xs font-semibold cursor-pointer transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Filter</span>
            </button>
          )}

          <div className="relative">
            <button
              type="button"
              onClick={() => setShowExportMenu(!showExportMenu)}
              disabled={exporting || loading}
              aria-expanded={showExportMenu}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-btn-primary hover:bg-btn-primary-hover text-btn-primary-text text-xs font-semibold transition-colors cursor-pointer shrink-0 disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{exporting ? 'Mengekspor...' : 'Ekspor Laporan'}</span>
              <ChevronDown className="w-3.5 h-3.5 opacity-80" />
            </button>

            {showExportMenu && (
              <div className="absolute left-0 sm:left-auto sm:right-0 mt-2 w-56 max-w-[calc(100vw-2rem)] bg-surface border border-border rounded-[1.25rem] shadow-lg py-2 z-30">
                <div className="px-4 py-1.5 text-xs font-bold text-muted">
                  Pilih format unduhan
                </div>
                <button
                  type="button"
                  onClick={handleExportExcel}
                  className="w-full flex items-center gap-2.5 px-4 py-2.5 text-xs font-semibold text-text hover:bg-surface-raised transition-colors text-left cursor-pointer"
                >
                  <FileSpreadsheet className="w-4 h-4 text-lime-deep" />
                  <span>Unduh Excel (.xlsx)</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportPDF}
                  className="w-full flex items-center gap-2.5 px-4 py-2.5 text-xs font-semibold text-text hover:bg-surface-raised transition-colors text-left cursor-pointer"
                >
                  <FileDown className="w-4 h-4 text-peach-deep" />
                  <span>Unduh PDF Buku Agenda</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Tabs Header */}
      <div className="bg-surface border border-border rounded-[1.5rem] p-2 flex items-center gap-1.5 text-xs font-semibold overflow-x-auto">
        <button
          type="button"
          onClick={() => setActiveTab('rekap_masuk')}
          className={`px-4 py-2 rounded-full whitespace-nowrap transition-colors cursor-pointer ${
            activeTab === 'rekap_masuk'
              ? 'bg-lime text-ink-fixed font-bold'
              : 'text-muted hover:text-text hover:bg-surface-raised'
          }`}
        >
          Rekap Surat Masuk ({totalIn})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('rekap_keluar')}
          className={`px-4 py-2 rounded-full whitespace-nowrap transition-colors cursor-pointer ${
            activeTab === 'rekap_keluar'
              ? 'bg-lime text-ink-fixed font-bold'
              : 'text-muted hover:text-text hover:bg-surface-raised'
          }`}
        >
          Rekap Surat Keluar ({totalOut})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('jenis')}
          className={`px-4 py-2 rounded-full whitespace-nowrap transition-colors cursor-pointer ${
            activeTab === 'jenis'
              ? 'bg-lime text-ink-fixed font-bold'
              : 'text-muted hover:text-text hover:bg-surface-raised'
          }`}
        >
          Klasifikasi & Jenis Surat
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('status')}
          className={`px-4 py-2 rounded-full whitespace-nowrap transition-colors cursor-pointer ${
            activeTab === 'status'
              ? 'bg-lime text-ink-fixed font-bold'
              : 'text-muted hover:text-text hover:bg-surface-raised'
          }`}
        >
          Analisis Status & Tindak Lanjut
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('disposisi')}
          className={`px-4 py-2 rounded-full whitespace-nowrap transition-colors cursor-pointer ${
            activeTab === 'disposisi'
              ? 'bg-lime text-ink-fixed font-bold'
              : 'text-muted hover:text-text hover:bg-surface-raised'
          }`}
        >
          Rekap Disposisi ({filteredDispositions.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('persetujuan')}
          className={`px-4 py-2 rounded-full whitespace-nowrap transition-colors cursor-pointer ${
            activeTab === 'persetujuan'
              ? 'bg-lime text-ink-fixed font-bold'
              : 'text-muted hover:text-text hover:bg-surface-raised'
          }`}
        >
          Persetujuan & Tanda Tangan
        </button>
      </div>

      {/* 4 Stat Cards Row */}
      {loading ? (
        <StatCardSkeleton count={4} />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <div className="bg-surface border border-border rounded-[1.5rem] p-5">
            <div className="flex items-center gap-2 text-xs font-semibold text-muted">
              <span className="w-2.5 h-2.5 rounded-full bg-sky-deep" />
              <span>Surat Masuk</span>
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-text mt-2">
              {totalIn}
            </div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-lime-deep bg-lime-soft px-3 py-1 rounded-full mt-3">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{completedIn} selesai ditindaklanjuti</span>
            </div>
          </div>

          <div className="bg-surface border border-border rounded-[1.5rem] p-5">
            <div className="flex items-center gap-2 text-xs font-semibold text-muted">
              <span className="w-2.5 h-2.5 rounded-full bg-lime" />
              <span>Surat Keluar</span>
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-text mt-2">
              {totalOut}
            </div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-lime-deep bg-lime-soft px-3 py-1 rounded-full mt-3">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{completedOut} berpenomoran resmi</span>
            </div>
          </div>

          <div className="bg-surface border border-border rounded-[1.5rem] p-5">
            <div className="flex items-center gap-2 text-xs font-semibold text-muted">
              <span className="w-2.5 h-2.5 rounded-full bg-lilac-deep" />
              <span>Disposisi Pimpinan</span>
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-text mt-2">
              {filteredDispositions.length}
            </div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-lilac-deep bg-lilac px-3 py-1 rounded-full mt-3">
              <Clock className="w-3.5 h-3.5" />
              <span>{activeDisps} lembar aktif berjalan</span>
            </div>
          </div>

          <div className="bg-surface border border-border rounded-[1.5rem] p-5">
            <div className="flex items-center gap-2 text-xs font-semibold text-muted">
              <span className="w-2.5 h-2.5 rounded-full bg-peach-deep" />
              <span>Klasifikasi Terdaftar</span>
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold text-text mt-2">
              {letterTypes.length}
            </div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-text bg-surface-raised border border-border px-3 py-1 rounded-full mt-3">
              <span>Standar Naskah Dinas Sekolah</span>
            </div>
          </div>
        </div>
      )}

      {/* Tab Specific Content Table */}
      <div className="bg-surface border border-border rounded-[1.5rem] overflow-hidden p-5 sm:p-6">
        {loading ? (
          <TableSkeleton rows={5} cols={6} />
        ) : (
          <>
            {activeTab === 'rekap_masuk' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-text">Buku Agenda Rekapitulasi Surat Masuk</h3>
                  <button
                    type="button"
                    onClick={handleExportExcel}
                    className="px-4 py-2 rounded-full bg-surface-raised border border-border text-text hover:bg-btn-primary hover:text-btn-primary-text text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>Unduh XLSX</span>
                  </button>
                </div>
                {filteredIncoming.length === 0 ? (
                  <EmptyState
                    icon={FileText}
                    title="Belum ada data surat masuk pada periode ini"
                    description="Sesuaikan filter tanggal untuk melihat data surat masuk lainnya."
                    actionLabel={hasDateFilter ? 'Reset Filter' : undefined}
                    onAction={hasDateFilter ? resetDateFilter : undefined}
                  />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-surface-raised text-muted font-semibold border-b border-border">
                          <th className="py-3 px-4 rounded-l-xl">No. Agenda</th>
                          <th className="py-3 px-4">Nomor Surat Asal</th>
                          <th className="py-3 px-4">Pengirim</th>
                          <th className="py-3 px-4">Perihal</th>
                          <th className="py-3 px-4">Tgl Diterima</th>
                          <th className="py-3 px-4 rounded-r-xl">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {filteredIncoming.map(l => (
                          <tr key={l.id} className="hover:bg-surface-raised/60 transition-colors">
                            <td className="py-3 px-4 font-mono font-bold text-text">{l.agenda_number}</td>
                            <td className="py-3 px-4 font-mono text-muted">{l.letter_number}</td>
                            <td className="py-3 px-4 font-semibold text-text">{l.sender_name}</td>
                            <td className="py-3 px-4 text-muted max-w-xs truncate">{l.subject}</td>
                            <td className="py-3 px-4 text-muted whitespace-nowrap">{formatDateIndo(l.received_date)}</td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <span className="px-3 py-1 rounded-full text-xs font-semibold bg-sky text-sky-deep capitalize">
                                {l.status.replace(/_/g, ' ')}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'rekap_keluar' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-text">Buku Agenda Rekapitulasi Surat Keluar</h3>
                  <button
                    type="button"
                    onClick={handleExportExcel}
                    className="px-4 py-2 rounded-full bg-surface-raised border border-border text-text hover:bg-btn-primary hover:text-btn-primary-text text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>Unduh XLSX</span>
                  </button>
                </div>
                {filteredOutgoing.length === 0 ? (
                  <EmptyState
                    icon={FileText}
                    title="Belum ada data surat keluar pada periode ini"
                    description="Sesuaikan filter tanggal untuk melihat data surat keluar lainnya."
                    actionLabel={hasDateFilter ? 'Reset Filter' : undefined}
                    onAction={hasDateFilter ? resetDateFilter : undefined}
                  />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-surface-raised text-muted font-semibold border-b border-border">
                          <th className="py-3 px-4 rounded-l-xl">No. Surat Resmi</th>
                          <th className="py-3 px-4">Draft Nomor</th>
                          <th className="py-3 px-4">Tujuan / Penerima</th>
                          <th className="py-3 px-4">Perihal</th>
                          <th className="py-3 px-4">Tanggal Terbit</th>
                          <th className="py-3 px-4 rounded-r-xl">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {filteredOutgoing.map(l => (
                          <tr key={l.id} className="hover:bg-surface-raised/60 transition-colors">
                            <td className="py-3 px-4 font-mono font-bold text-text">{l.reference_number || '-'}</td>
                            <td className="py-3 px-4 font-mono text-muted">{l.draft_number}</td>
                            <td className="py-3 px-4 font-semibold text-text">{l.recipient_name}</td>
                            <td className="py-3 px-4 text-muted max-w-xs truncate">{l.subject}</td>
                            <td className="py-3 px-4 text-muted whitespace-nowrap">{l.issued_date ? formatDateIndo(l.issued_date) : '-'}</td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <span className="px-3 py-1 rounded-full text-xs font-semibold bg-lime-soft text-lime-deep capitalize">
                                {l.status.replace(/_/g, ' ')}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'jenis' && (
              <div className="space-y-4">
                <h3 className="text-sm font-bold text-text">Klasifikasi & Pola Surat Dinas Sekolah</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {letterTypes.map(t => {
                    const countIn = filteredIncoming.filter(l => l.letter_type_id === t.id).length;
                    const countOut = filteredOutgoing.filter(l => l.letter_type_id === t.id).length;
                    return (
                      <div key={t.id} className="p-4 rounded-[1.25rem] bg-surface-raised border border-border space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-text text-xs sm:text-sm">{t.name}</span>
                          <span className="font-mono text-xs font-bold px-2.5 py-0.5 bg-lime text-ink-fixed rounded-full shrink-0">
                            {t.code}
                          </span>
                        </div>
                        <p className="text-xs text-muted leading-snug">{t.description}</p>
                        <div className="pt-2 border-t border-border flex items-center justify-between text-xs text-text font-semibold">
                          <span>Surat Masuk: {countIn}</span>
                          <span>Surat Keluar: {countOut}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {activeTab === 'status' && (
              <div className="space-y-4">
                <h3 className="text-sm font-bold text-text">Matriks Status Tindak Lanjut Persuratan</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="p-5 rounded-[1.25rem] bg-surface-raised border border-border space-y-2.5">
                    <span className="font-bold text-text text-xs block border-b border-border pb-2">
                      Surat Masuk Berdasarkan Status
                    </span>
                    <div className="space-y-1.5 text-xs">
                      {['baru_diterima', 'menunggu_disposisi', 'didisposisikan', 'sedang_ditindaklanjuti', 'selesai'].map(st => {
                        const cnt = filteredIncoming.filter(l => l.status === st).length;
                        return (
                          <div key={st} className="flex justify-between py-1.5 border-b border-border last:border-b-0 text-muted">
                            <span className="capitalize">{st.replace(/_/g, ' ')}</span>
                            <strong className="text-text">{cnt} surat</strong>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="p-5 rounded-[1.25rem] bg-surface-raised border border-border space-y-2.5">
                    <span className="font-bold text-text text-xs block border-b border-border pb-2">
                      Surat Keluar Berdasarkan Status
                    </span>
                    <div className="space-y-1.5 text-xs">
                      {['draft', 'diajukan', 'diperiksa_tu', 'menunggu_persetujuan', 'disetujui', 'diterbitkan', 'perlu_revisi'].map(st => {
                        const cnt = filteredOutgoing.filter(l => l.status === st).length;
                        return (
                          <div key={st} className="flex justify-between py-1.5 border-b border-border last:border-b-0 text-muted">
                            <span className="capitalize">{st.replace(/_/g, ' ')}</span>
                            <strong className="text-text">{cnt} surat</strong>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'disposisi' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-text">Rekapitulasi Lembar Disposisi Kepala Sekolah</h3>
                  <button
                    type="button"
                    onClick={handleExportExcel}
                    className="px-4 py-2 rounded-full bg-surface-raised border border-border text-text hover:bg-btn-primary hover:text-btn-primary-text text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>Unduh XLSX</span>
                  </button>
                </div>
                {filteredDispositions.length === 0 ? (
                  <EmptyState
                    icon={BarChart3}
                    title="Belum ada data disposisi pada periode ini"
                    description="Sesuaikan filter tanggal untuk melihat data disposisi lainnya."
                    actionLabel={hasDateFilter ? 'Reset Filter' : undefined}
                    onAction={hasDateFilter ? resetDateFilter : undefined}
                  />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-surface-raised text-muted font-semibold border-b border-border">
                          <th className="py-3 px-4 rounded-l-xl">ID Disposisi</th>
                          <th className="py-3 px-4">Surat Masuk</th>
                          <th className="py-3 px-4">Instruksi Pimpinan</th>
                          <th className="py-3 px-4">Penerima</th>
                          <th className="py-3 px-4">Batas Waktu</th>
                          <th className="py-3 px-4 rounded-r-xl">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {filteredDispositions.map(d => (
                          <tr key={d.id} className="hover:bg-surface-raised/60 transition-colors">
                            <td className="py-3 px-4 font-mono font-bold text-text">{d.id}</td>
                            <td className="py-3 px-4 max-w-xs truncate text-text">{d.incoming_letter?.subject || '-'}</td>
                            <td className="py-3 px-4 max-w-xs truncate text-muted">{d.instruction}</td>
                            <td className="py-3 px-4 font-semibold text-text">
                              {(d.recipients || []).map(r => r.user?.full_name || r.recipient_role).join(', ')}
                            </td>
                            <td className="py-3 px-4 text-muted whitespace-nowrap">{d.deadline ? formatDateIndo(d.deadline) : '-'}</td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <span className="px-3 py-1 rounded-full text-xs font-semibold bg-lilac text-lilac-deep capitalize">
                                {d.status.replace(/_/g, ' ')}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'persetujuan' && (
              <div className="space-y-4">
                <h3 className="text-sm font-bold text-text">Rekapitulasi Persetujuan & Penandatanganan</h3>
                {filteredOutgoing.length === 0 ? (
                  <EmptyState
                    icon={FileText}
                    title="Belum ada data persetujuan pada periode ini"
                    description="Sesuaikan filter tanggal untuk melihat data persetujuan lainnya."
                    actionLabel={hasDateFilter ? 'Reset Filter' : undefined}
                    onAction={hasDateFilter ? resetDateFilter : undefined}
                  />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-surface-raised text-muted font-semibold border-b border-border">
                          <th className="py-3 px-4 rounded-l-xl">No. Draft</th>
                          <th className="py-3 px-4">Perihal</th>
                          <th className="py-3 px-4">Pengaju</th>
                          <th className="py-3 px-4">Penyetuju (Kepsek)</th>
                          <th className="py-3 px-4">Nomor Surat Resmi</th>
                          <th className="py-3 px-4 rounded-r-xl">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {filteredOutgoing.map(l => (
                          <tr key={l.id} className="hover:bg-surface-raised/60 transition-colors">
                            <td className="py-3 px-4 font-mono font-bold text-text">{l.draft_number}</td>
                            <td className="py-3 px-4 font-semibold text-text">{l.subject}</td>
                            <td className="py-3 px-4 text-muted">{l.creator?.full_name || 'Staf'}</td>
                            <td className="py-3 px-4 text-muted">
                              {l.approver?.full_name ||
                                (l.status === 'disetujui' || l.status === 'diterbitkan'
                                  ? settings?.principal_name || 'Kepala Sekolah'
                                  : '-')}
                            </td>
                            <td className="py-3 px-4 font-mono font-bold text-lilac-deep">{l.reference_number || '-'}</td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <span className="px-3 py-1 rounded-full text-xs font-semibold bg-surface-raised border border-border text-text capitalize">
                                {l.status.replace(/_/g, ' ')}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
