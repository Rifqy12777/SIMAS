import React, { useState, useEffect, useMemo } from 'react';
import { useToast } from '../context/ToastContext';
import { api } from '../services/api';
import { ArchiveRecord, SchoolSettings } from '../types';
import { formatDateIndo } from '../utils/formatters';
import { downloadArchiveRecord, exportArchivesToExcel } from '../utils/exportUtils';
import { useDebounce } from '../hooks/useDebounce';
import { TableSkeleton, CardListSkeleton } from '../components/common/SkeletonLoaders';
import { EmptyState } from '../components/common/EmptyState';
import { HelperTooltip } from '../components/common/HelperTooltip';
import {
  Archive,
  Search,
  ChevronDown,
  Eye,
  Download,
  ChevronLeft,
  ChevronRight,
  FileText,
  X,
  RotateCcw
} from 'lucide-react';

export const ArchivesPage: React.FC = () => {
  const { success, error } = useToast();

  const [archives, setArchives] = useState<ArchiveRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState('all');
  const [yearFilter, setYearFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearch = useDebounce(searchQuery, 300);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 7;

  const [selectedArchive, setSelectedArchive] = useState<ArchiveRecord | null>(null);
  const [settings, setSettings] = useState<SchoolSettings | null>(null);

  const loadData = async (qVal: string) => {
    try {
      setLoading(true);
      const [data, setts] = await Promise.all([
        api.getArchives({
          q: qVal,
          type: typeFilter,
          year: yearFilter
        }),
        api.getSchoolSettings().catch(() => null)
      ]);
      setArchives(data);
      if (setts) setSettings(setts);
    } catch (err: any) {
      console.error(err);
      error(err.message || 'Gagal memuat arsip digital', 'Kesalahan Sistem');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setCurrentPage(1);
    loadData(debouncedSearch);
  }, [debouncedSearch, typeFilter, yearFilter]);

  const availableYears = useMemo(() => {
    const base = new Set<string>(['2026', '2025', '2024']);
    archives.forEach(a => {
      if (a.year) base.add(String(a.year));
    });
    return Array.from(base).sort((a, b) => Number(b) - Number(a));
  }, [archives]);

  const filteredArchives = useMemo(() => {
    return archives.filter(rec => {
      if (dateFrom && rec.date && rec.date.slice(0, 10) < dateFrom) return false;
      if (dateTo && rec.date && rec.date.slice(0, 10) > dateTo) return false;
      return true;
    });
  }, [archives, dateFrom, dateTo]);

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    typeFilter !== 'all' ||
    yearFilter !== 'all' ||
    dateFrom !== '' ||
    dateTo !== '';

  const handleResetFilters = () => {
    setSearchQuery('');
    setTypeFilter('all');
    setYearFilter('all');
    setDateFrom('');
    setDateTo('');
    setCurrentPage(1);
  };

  const handleDownload = (record: ArchiveRecord) => {
    try {
      const activeSettings: SchoolSettings = settings || {
        id: '1',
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
        letterhead_header: 'PEMERINTAH PROVINSI DAERAH KHUSUS IBUKOTA JAKARTA\nDINAS PENDIDIKAN',
        letterhead_footer: 'Jl. B7. Cipinang Pulo, Jatinegara, Jakarta Timur 13410',
        number_format_incoming: 'AGD/{year}/{seq}',
        number_format_outgoing: '{seq}/{dept}/{month_rom}/{year}',
        timezone: 'Asia/Jakarta',
        retention_period_years: 5
      };
      downloadArchiveRecord(record, activeSettings);
      success(
        `Berkas arsip digital ${record.letter_number} berhasil diunduh ke perangkat Anda.`,
        'Unduh Arsip Berhasil'
      );
    } catch (err: any) {
      error(err.message || 'Gagal mengunduh arsip digital', 'Unduh Gagal');
    }
  };

  const totalPages = Math.max(1, Math.ceil(filteredArchives.length / itemsPerPage));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const paginatedArchives = filteredArchives.slice(
    (safeCurrentPage - 1) * itemsPerPage,
    safeCurrentPage * itemsPerPage
  );

  return (
    <div className="p-4 sm:p-6 lg:p-7 max-w-[1600px] mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-ink">
            Arsip Dokumen & Naskah Digital
          </h1>
          <div className="flex flex-wrap items-center gap-2 mt-1">
            <p className="text-xs sm:text-sm text-ink/75">
              Penyimpanan terpusat dokumen persuratan sekolah dengan retensi data terintegrasi ({filteredArchives.length} berkas).
            </p>
            <HelperTooltip
              term="Ordner & Rak"
              explanation="Ordner dan rak adalah map/lemari fisik tempat penyimpanan salinan kertas surat resmi di ruang Tata Usaha agar cocok dengan arsip digital."
            />
            <HelperTooltip
              term="Retensi Arsip"
              explanation="Masa simpan resmi dokumen sebelum dimusnahkan atau dipindahkan ke arsip statis sesuai standar tata naskah dinas."
            />
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            try {
              const schoolName = settings?.school_name || 'SMK NEGERI 46 JAKARTA';
              exportArchivesToExcel(filteredArchives, schoolName);
              success('Rekap arsip digital (.xlsx) berhasil diunduh.', 'Ekspor Selesai');
            } catch (err: any) {
              error(err.message || 'Gagal mengekspor arsip digital', 'Ekspor Gagal');
            }
          }}
          disabled={filteredArchives.length === 0}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white hover:bg-ink hover:text-white text-ink text-xs font-semibold transition-colors cursor-pointer shrink-0 disabled:opacity-50 self-start sm:self-auto"
        >
          <Download className="w-4 h-4" />
          <span>Ekspor Rekap Arsip (.xlsx)</span>
        </button>
      </div>

      {/* Filter Strip */}
      <div className="bg-white rounded-[1.5rem] p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-ink/55 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Cari nomor agenda, nomor surat, perihal, atau instansi..."
              aria-label="Cari dokumen arsip"
              className="w-full pl-10 pr-4 py-2.5 text-xs rounded-full bg-canvas text-ink border border-transparent focus:bg-white focus:outline-none focus:border-lilac-deep"
            />
          </div>

          <div className="relative min-w-[150px]">
            <select
              value={typeFilter}
              onChange={e => {
                setTypeFilter(e.target.value);
                setCurrentPage(1);
              }}
              aria-label="Filter tipe arsip"
              className="w-full appearance-none pl-4 pr-9 py-2.5 text-xs rounded-full bg-canvas text-ink font-semibold border border-transparent focus:bg-white focus:outline-none focus:border-lilac-deep"
            >
              <option value="all">Semua Arsip</option>
              <option value="masuk">Surat Masuk</option>
              <option value="keluar">Surat Keluar</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-ink/60 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          <div className="relative min-w-[135px]">
            <select
              value={yearFilter}
              onChange={e => {
                setYearFilter(e.target.value);
                setCurrentPage(1);
              }}
              aria-label="Filter tahun arsip"
              className="w-full appearance-none pl-4 pr-9 py-2.5 text-xs rounded-full bg-canvas text-ink font-semibold border border-transparent focus:bg-white focus:outline-none focus:border-lilac-deep"
            >
              <option value="all">Semua Tahun</option>
              {availableYears.map(yr => (
                <option key={yr} value={String(yr)}>
                  {yr}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-ink/60 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              value={dateFrom}
              onChange={e => {
                setDateFrom(e.target.value);
                setCurrentPage(1);
              }}
              aria-label="Tanggal mulai arsip"
              className="px-3.5 py-2 text-xs rounded-full bg-canvas text-ink border border-transparent focus:bg-white focus:outline-none focus:border-lilac-deep"
            />
            <span className="text-xs text-ink/65">s/d</span>
            <input
              type="date"
              value={dateTo}
              onChange={e => {
                setDateTo(e.target.value);
                setCurrentPage(1);
              }}
              aria-label="Tanggal akhir arsip"
              className="px-3.5 py-2 text-xs rounded-full bg-canvas text-ink border border-transparent focus:bg-white focus:outline-none focus:border-lilac-deep"
            />
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-canvas text-ink hover:bg-ink/10 text-xs font-semibold cursor-pointer transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Filter</span>
            </button>
          )}
        </div>
      </div>

      {/* Loading / Empty / Content */}
      {loading ? (
        <>
          <div className="md:hidden">
            <CardListSkeleton count={4} />
          </div>
          <div className="hidden md:block">
            <TableSkeleton rows={6} cols={8} />
          </div>
        </>
      ) : filteredArchives.length === 0 ? (
        <EmptyState
          icon={Archive}
          title={hasActiveFilters ? 'Tidak ada arsip yang cocok' : 'Belum ada dokumen arsip'}
          description={
            hasActiveFilters
              ? 'Coba ubah kata kunci pencarian, tipe surat, atau rentang tanggal yang dipilih.'
              : 'Dokumen surat masuk dan surat keluar resmi akan otomatis terarsip di sini.'
          }
          actionLabel={hasActiveFilters ? 'Reset Filter' : undefined}
          onAction={hasActiveFilters ? handleResetFilters : undefined}
        />
      ) : (
        <div className="bg-white rounded-[1.5rem] overflow-hidden">
          {/* Mobile Cards View */}
          <div className="md:hidden divide-y divide-canvas">
            {paginatedArchives.map(rec => (
              <div key={`${rec.source_type}-${rec.id}`} className="p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-semibold ${
                      rec.source_type === 'masuk'
                        ? 'bg-sky text-ink'
                        : 'bg-lime-soft text-lime-deep'
                    }`}
                  >
                    {rec.source_type === 'masuk' ? 'Surat Masuk' : 'Surat Keluar'}
                  </span>
                  <span className="text-xs font-mono text-ink/70">{rec.year}</span>
                </div>
                <div>
                  <p className="text-xs font-mono font-bold text-ink">
                    {rec.agenda_number} · {rec.letter_number}
                  </p>
                  <p className="text-sm font-semibold text-ink mt-0.5">{rec.subject}</p>
                  <p className="text-xs text-ink/75 mt-0.5">{rec.sender_or_recipient}</p>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-canvas">
                  <span className="text-xs text-ink/70">{formatDateIndo(rec.date)}</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedArchive(rec)}
                      className="px-3.5 py-1.5 rounded-full bg-canvas text-ink text-xs font-semibold hover:bg-ink/10 cursor-pointer"
                    >
                      Detail
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownload(rec)}
                      className="px-3.5 py-1.5 rounded-full bg-ink text-white text-xs font-semibold hover:bg-ink-soft cursor-pointer"
                    >
                      Unduh
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Table View */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-canvas text-ink/75 font-semibold">
                  <th className="py-3.5 px-4">Tipe</th>
                  <th className="py-3.5 px-4">No. Agenda / Draft</th>
                  <th className="py-3.5 px-4">Nomor Surat</th>
                  <th className="py-3.5 px-4">Jenis Dokumen</th>
                  <th className="py-3.5 px-4">Perihal</th>
                  <th className="py-3.5 px-4">Asal / Tujuan</th>
                  <th className="py-3.5 px-4">Tahun</th>
                  <th className="py-3.5 px-4 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-canvas">
                {paginatedArchives.map(rec => (
                  <tr key={`${rec.source_type}-${rec.id}`} className="hover:bg-canvas/55 transition-colors">
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span
                        className={`px-3 py-1 rounded-full text-xs font-semibold ${
                          rec.source_type === 'masuk'
                            ? 'bg-sky text-ink'
                            : 'bg-lime-soft text-lime-deep'
                        }`}
                      >
                        {rec.source_type === 'masuk' ? 'Surat Masuk' : 'Surat Keluar'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-mono font-bold text-ink tabular-nums">
                      {rec.agenda_number}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-ink/80 tabular-nums">
                      {rec.letter_number}
                    </td>
                    <td className="py-3.5 px-4 font-medium text-ink/80">
                      {rec.type_name}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-ink max-w-xs truncate" title={rec.subject}>
                      {rec.subject}
                    </td>
                    <td className="py-3.5 px-4 text-ink/80 max-w-xs truncate">
                      {rec.sender_or_recipient}
                    </td>
                    <td className="py-3.5 px-4 text-ink/75 font-mono tabular-nums">
                      {rec.year}
                    </td>
                    <td className="py-3.5 px-4 text-center whitespace-nowrap">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSelectedArchive(rec)}
                          aria-label={`Lihat detail arsip ${rec.letter_number}`}
                          className="p-2 text-ink/70 hover:text-ink hover:bg-canvas rounded-full transition-colors cursor-pointer"
                          title="Lihat Detail Arsip"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownload(rec)}
                          aria-label={`Unduh arsip ${rec.letter_number}`}
                          className="p-2 text-ink/70 hover:text-lime-deep hover:bg-lime-soft rounded-full transition-colors cursor-pointer"
                          title="Unduh Salinan Digital"
                        >
                          <Download className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer */}
          <div className="p-4 border-t border-canvas flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-ink/75">
            <div>
              Menampilkan{' '}
              <span className="font-semibold text-ink">
                {filteredArchives.length === 0 ? 0 : (safeCurrentPage - 1) * itemsPerPage + 1} -{' '}
                {Math.min(safeCurrentPage * itemsPerPage, filteredArchives.length)}
              </span>{' '}
              dari <span className="font-semibold text-ink">{filteredArchives.length} dokumen arsip</span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setCurrentPage(Math.max(1, safeCurrentPage - 1))}
                disabled={safeCurrentPage <= 1}
                aria-label="Halaman sebelumnya"
                className="p-2 rounded-full bg-canvas text-ink hover:bg-ink/10 disabled:opacity-40 cursor-pointer transition-colors"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              {Array.from({ length: totalPages }, (_, i) => i + 1).map(p => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setCurrentPage(p)}
                  aria-label={`Halaman ${p}`}
                  className={`w-8 h-8 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                    safeCurrentPage === p
                      ? 'bg-ink text-lime'
                      : 'bg-canvas text-ink hover:bg-ink/10'
                  }`}
                >
                  {p}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setCurrentPage(Math.min(totalPages, safeCurrentPage + 1))}
                disabled={safeCurrentPage >= totalPages}
                aria-label="Halaman berikutnya"
                className="p-2 rounded-full bg-canvas text-ink hover:bg-ink/10 disabled:opacity-40 cursor-pointer transition-colors"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Pratinjau Detail Dokumen Arsip */}
      {selectedArchive && (
        <div className="fixed inset-0 z-50 bg-ink/60 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-[1.5rem] max-w-lg w-full p-6 space-y-4 my-8">
            <div className="flex items-center justify-between pb-3 border-b border-canvas">
              <div>
                <span className="font-mono text-xs font-bold text-lilac-deep">
                  {selectedArchive.agenda_number} · {selectedArchive.letter_number}
                </span>
                <h3 className="text-sm font-bold text-ink mt-0.5">
                  Detail Berkas Arsip Digital
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedArchive(null)}
                aria-label="Tutup pratinjau arsip"
                className="p-2 text-ink/70 hover:text-ink rounded-full hover:bg-canvas cursor-pointer transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-4 bg-canvas rounded-[1.25rem] space-y-2">
                <div className="flex justify-between gap-2">
                  <span className="text-ink/70">Tipe Berkas:</span>
                  <span className="font-bold text-ink capitalize">{selectedArchive.source_type}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-ink/70">Klasifikasi:</span>
                  <span className="font-semibold text-ink">{selectedArchive.type_name}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-ink/70">Pihak Terkait:</span>
                  <span className="font-semibold text-ink text-right">{selectedArchive.sender_or_recipient}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-ink/70">Tanggal Pencatatan:</span>
                  <span className="text-ink font-medium">{formatDateIndo(selectedArchive.date)}</span>
                </div>
                <div className="flex justify-between gap-2 items-center">
                  <span className="text-ink/70">Status Dokumen:</span>
                  <span className="px-2.5 py-0.5 rounded-full bg-lime-soft text-lime-deep font-semibold capitalize">
                    {selectedArchive.status.replace(/_/g, ' ')}
                  </span>
                </div>
              </div>

              <div>
                <span className="text-ink/70 block mb-1.5 font-semibold">Perihal Surat:</span>
                <p className="p-3.5 bg-canvas rounded-[1.25rem] font-semibold text-ink">
                  {selectedArchive.subject}
                </p>
              </div>

              <div className="p-3.5 bg-sky rounded-[1.25rem] flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className="w-9 h-9 rounded-full bg-white text-ink flex items-center justify-center shrink-0">
                    <FileText className="w-4 h-4" />
                  </span>
                  <div>
                    <span className="font-bold text-ink block">
                      {selectedArchive.file_name || `Arsip_${selectedArchive.agenda_number.replace(/\//g, '_')}.pdf`}
                    </span>
                    <span className="text-xs text-ink/75 block">Tersimpan dalam arsip digital sekolah</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-canvas flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setSelectedArchive(null)}
                className="px-4 py-2.5 rounded-full bg-canvas text-ink text-xs font-semibold hover:bg-ink/10 cursor-pointer transition-colors"
              >
                Tutup
              </button>
              <button
                type="button"
                onClick={() => {
                  handleDownload(selectedArchive);
                  setSelectedArchive(null);
                }}
                className="px-5 py-2.5 rounded-full bg-ink hover:bg-ink-soft text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Download className="w-3.5 h-3.5 text-lime" />
                <span>Unduh Dokumen Asli</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
