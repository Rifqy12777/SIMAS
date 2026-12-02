import React, { useState, useEffect } from 'react';
import { useAuth, triggerBadgeRefresh } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api } from '../services/api';
import { OutgoingLetter, SchoolSettings, OutgoingStatus } from '../types';
import { formatDateIndo } from '../utils/formatters';
import { useDebounce } from '../hooks/useDebounce';
import { LetterPreviewModal } from '../components/letters/LetterPreviewModal';
import { exportOfficialLetterToPDF } from '../utils/exportUtils';
import { TableSkeleton, CardListSkeleton } from '../components/common/SkeletonLoaders';
import { EmptyState } from '../components/common/EmptyState';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { WorkflowStepper } from '../components/common/WorkflowStepper';
import { HelperTooltip } from '../components/common/HelperTooltip';
import {
  CheckSquare,
  CheckCircle2,
  Eye,
  ChevronLeft,
  ChevronRight,
  X,
  RotateCcw,
  Ban,
  Download,
  ShieldCheck,
  FileSearch,
  Search
} from 'lucide-react';

export const ApprovalPage: React.FC = () => {
  const { user } = useAuth();
  const { success, warning, error } = useToast();

  const [activeTab, setActiveTab] = useState<'pending' | 'revision' | 'history'>('pending');
  const [letters, setLetters] = useState<OutgoingLetter[]>([]);
  const [settings, setSettings] = useState<SchoolSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearch = useDebounce(searchQuery, 300);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 6;

  // Selected for review modal
  const [selectedLetter, setSelectedLetter] = useState<OutgoingLetter | null>(null);
  const [approveTarget, setApproveTarget] = useState<OutgoingLetter | null>(null);
  const [showRevisionModal, setShowRevisionModal] = useState(false);
  const [revisionNotes, setRevisionNotes] = useState('');
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectionNotes, setRejectionNotes] = useState('');
  const [previewLetterModal, setPreviewLetterModal] = useState<OutgoingLetter | null>(null);

  const loadData = async () => {
    try {
      setLoading(true);
      const [lettersData, settingsData] = await Promise.all([
        api.getOutgoingLetters(),
        api.getSchoolSettings().catch(() => null)
      ]);
      setLetters(lettersData);
      if (settingsData) setSettings(settingsData);
    } catch (err: any) {
      console.error(err);
      error(err.message || 'Gagal memuat data persetujuan', 'Kesalahan Sistem');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    setCurrentPage(1);
  }, [debouncedSearch, activeTab]);

  const pendingLetters = letters.filter(
    l =>
      l.status === 'menunggu_persetujuan' ||
      l.status === 'diajukan' ||
      l.status === 'diperiksa_tu'
  );
  const revisionLetters = letters.filter(l => l.status === 'perlu_revisi');
  const historyLetters = letters.filter(
    l => l.status === 'disetujui' || l.status === 'diterbitkan' || l.status === 'ditolak'
  );

  const baseList =
    activeTab === 'pending'
      ? pendingLetters
      : activeTab === 'revision'
      ? revisionLetters
      : historyLetters;

  const currentList = baseList.filter(item => {
    if (!debouncedSearch.trim()) return true;
    const q = debouncedSearch.toLowerCase();
    return (
      item.subject?.toLowerCase().includes(q) ||
      item.draft_number?.toLowerCase().includes(q) ||
      item.reference_number?.toLowerCase().includes(q) ||
      item.recipient_name?.toLowerCase().includes(q) ||
      item.creator?.full_name?.toLowerCase().includes(q)
    );
  });

  const totalPages = Math.max(1, Math.ceil(currentList.length / itemsPerPage));
  const paginatedList = currentList.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const getActiveSettings = (): SchoolSettings =>
    settings || {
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
      letterhead_header: '',
      letterhead_footer: '',
      number_format_incoming: '',
      number_format_outgoing: '',
      timezone: 'Asia/Jakarta (WIB)',
      retention_period_years: 5
    };

  const getStatusBadge = (status: OutgoingStatus) => {
    switch (status) {
      case 'diajukan':
      case 'diperiksa_tu':
        return {
          label: 'Menunggu Pemeriksaan TU',
          cls: 'bg-lilac text-lilac-deep',
          icon: FileSearch
        };
      case 'menunggu_persetujuan':
        return {
          label: 'Menunggu Persetujuan Kepsek',
          cls: 'bg-peach text-peach-deep',
          icon: ShieldCheck
        };
      case 'perlu_revisi':
        return {
          label: 'Perlu Revisi',
          cls: 'bg-peach text-peach-deep',
          icon: RotateCcw
        };
      case 'disetujui':
        return {
          label: 'Disetujui Kepsek',
          cls: 'bg-lime-soft text-lime-deep',
          icon: CheckCircle2
        };
      case 'diterbitkan':
        return {
          label: 'Nomor Resmi Terbit',
          cls: 'bg-lime-soft text-lime-deep',
          icon: CheckCircle2
        };
      case 'ditolak':
        return {
          label: 'Ditolak',
          cls: 'bg-peach text-peach-deep',
          icon: Ban
        };
      default:
        return {
          label: status.replace(/_/g, ' '),
          cls: 'bg-surface-raised border border-border text-text',
          icon: null
        };
    }
  };

  const handleReviewByTU = async (letter: OutgoingLetter) => {
    try {
      setSubmitting(true);
      await api.reviewOutgoingLetter(letter.id, user?.id || 'u-admin-01');
      success(
        `Surat "${letter.subject}" (${letter.draft_number}) telah diverifikasi Tata Usaha dan diteruskan ke Kepala Sekolah.`,
        'Verifikasi TU Berhasil'
      );
      setSelectedLetter(null);
      triggerBadgeRefresh();
      await loadData();
    } catch (err: any) {
      error(err.message || 'Gagal memverifikasi surat', 'Kesalahan');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmApprove = async () => {
    if (!approveTarget) return;
    try {
      setSubmitting(true);
      await api.approveOutgoingLetter(approveTarget.id, user?.id || 'u-principal-01');
      success(
        `Surat "${approveTarget.subject}" (${approveTarget.draft_number}) telah resmi disetujui Kepala Sekolah.`,
        'Persetujuan Disahkan'
      );
      setApproveTarget(null);
      setSelectedLetter(null);
      triggerBadgeRefresh();
      await loadData();
    } catch (err: any) {
      error(err.message || 'Gagal menyetujui surat', 'Kesalahan');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendRevision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLetter) return;
    if (!revisionNotes.trim()) {
      warning('Harap masukkan catatan revisi untuk staf pengaju!', 'Catatan Kosong');
      return;
    }

    try {
      setSubmitting(true);
      await api.requestRevisionOutgoingLetter(selectedLetter.id, revisionNotes);
      warning(
        `Surat ${selectedLetter.draft_number} telah dikembalikan untuk revisi naskah.`,
        'Permintaan Revisi Terkirim'
      );
      setShowRevisionModal(false);
      setSelectedLetter(null);
      setRevisionNotes('');
      triggerBadgeRefresh();
      await loadData();
    } catch (err: any) {
      error(err.message || 'Gagal mengirim permintaan revisi', 'Kesalahan');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendRejection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLetter) return;
    if (!rejectionNotes.trim()) {
      warning('Harap berikan alasan penolakan surat!', 'Alasan Kosong');
      return;
    }

    try {
      setSubmitting(true);
      await api.rejectOutgoingLetter(selectedLetter.id, rejectionNotes);
      error(`Pengajuan surat ${selectedLetter.draft_number} telah ditolak.`, 'Pengajuan Ditolak');
      setShowRejectModal(false);
      setSelectedLetter(null);
      setRejectionNotes('');
      triggerBadgeRefresh();
      await loadData();
    } catch (err: any) {
      error(err.message || 'Gagal menolak surat', 'Kesalahan');
    } finally {
      setSubmitting(false);
    }
  };

  const isActionablePending = (status: OutgoingStatus) =>
    status === 'diajukan' || status === 'diperiksa_tu' || status === 'menunggu_persetujuan';

  return (
    <div className="p-4 sm:p-6 lg:p-7 max-w-[1600px] mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-text">
            Persetujuan & Verifikasi Surat Keluar
          </h1>
          <div className="flex flex-wrap items-center gap-2 mt-1">
            <p className="text-xs sm:text-sm text-muted">
              Tinjau draf naskah dinas, berikan catatan revisi, atau sahkan tanda tangan digital Kepala Sekolah.
            </p>
            <HelperTooltip
              term="Alur Persetujuan"
              explanation="Tata Usaha memeriksa kelengkapan naskah terlebih dahulu (lencana lilac), kemudian Kepala Sekolah memberikan pengesahan akhir (lencana peach)."
            />
          </div>
        </div>
      </div>

      {/* Tabs & Search */}
      <div className="bg-surface border border-border rounded-[1.5rem] p-3 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 bg-surface-raised border border-border p-1.5 rounded-full text-xs font-semibold overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('pending')}
            className={`px-4 py-2 rounded-full transition-colors flex items-center gap-2 cursor-pointer whitespace-nowrap ${
              activeTab === 'pending' ? 'bg-lime text-ink-fixed font-bold' : 'text-muted hover:text-text'
            }`}
          >
            <span>Menunggu Tindakan</span>
            <span
              className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                pendingLetters.length > 0
                  ? activeTab === 'pending'
                    ? 'bg-ink-fixed text-lime'
                    : 'bg-peach text-peach-deep'
                  : activeTab === 'pending'
                  ? 'bg-ink-fixed/15 text-ink-fixed'
                  : 'bg-surface border border-border text-text'
              }`}
            >
              {pendingLetters.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('revision')}
            className={`px-4 py-2 rounded-full transition-colors flex items-center gap-2 cursor-pointer whitespace-nowrap ${
              activeTab === 'revision' ? 'bg-lime text-ink-fixed font-bold' : 'text-muted hover:text-text'
            }`}
          >
            <span>Perlu Revisi</span>
            <span
              className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                activeTab === 'revision' ? 'bg-ink-fixed/15 text-ink-fixed' : 'bg-surface border border-border text-text'
              }`}
            >
              {revisionLetters.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className={`px-4 py-2 rounded-full transition-colors flex items-center gap-2 cursor-pointer whitespace-nowrap ${
              activeTab === 'history' ? 'bg-lime text-ink-fixed font-bold' : 'text-muted hover:text-text'
            }`}
          >
            <span>Riwayat Keputusan</span>
            <span
              className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                activeTab === 'history' ? 'bg-ink-fixed/15 text-ink-fixed' : 'bg-surface border border-border text-text'
              }`}
            >
              {historyLetters.length}
            </span>
          </button>
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="w-4 h-4 text-muted absolute left-4 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            aria-label="Cari pengajuan persetujuan"
            placeholder="Cari perihal, draft, atau pengaju..."
            className="w-full pl-10 pr-4 py-2.5 text-xs text-text placeholder:text-muted/70 rounded-full bg-surface-raised border border-border focus:bg-surface focus:outline-none focus:border-lilac-deep transition-colors"
          />
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <>
          <div className="hidden md:block">
            <TableSkeleton rows={6} cols={6} />
          </div>
          <div className="md:hidden">
            <CardListSkeleton count={4} />
          </div>
        </>
      ) : paginatedList.length === 0 ? (
        <EmptyState
          icon={CheckSquare}
          title={
            searchQuery.trim()
              ? 'Tidak ada pengajuan yang cocok'
              : activeTab === 'pending'
              ? 'Tidak ada surat yang menunggu pemeriksaan'
              : activeTab === 'revision'
              ? 'Tidak ada surat yang perlu direvisi'
              : 'Belum ada riwayat keputusan'
          }
          description={
            searchQuery.trim()
              ? 'Coba ubah kata kunci pencarian untuk melihat pengajuan lainnya.'
              : activeTab === 'pending'
              ? 'Semua pengajuan surat keluar saat ini telah ditindaklanjuti.'
              : 'Daftar pengajuan sesuai kategori tab akan tampil di sini.'
          }
          actionLabel={searchQuery.trim() ? 'Reset Pencarian' : undefined}
          onAction={searchQuery.trim() ? () => setSearchQuery('') : undefined}
        />
      ) : (
        <div className="bg-surface border border-border rounded-[1.5rem] overflow-hidden">
          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-surface-raised text-muted font-semibold border-b border-border">
                  <th className="py-3.5 px-4">No. Surat / Draft</th>
                  <th className="py-3.5 px-4">Perihal Surat</th>
                  <th className="py-3.5 px-4">Tujuan / Penerima</th>
                  <th className="py-3.5 px-4">Pengaju / Pembuat</th>
                  <th className="py-3.5 px-4">Tanggal</th>
                  <th className="py-3.5 px-4">Tahap / Status</th>
                  <th className="py-3.5 px-4 text-center">Tindakan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {paginatedList.map(item => {
                  const badge = getStatusBadge(item.status);
                  const BadgeIcon = badge.icon;
                  return (
                    <tr key={item.id} className="hover:bg-surface-raised/60 transition-colors">
                      <td className="py-3.5 px-4 font-mono font-bold text-text tabular-nums">
                        {item.reference_number || item.draft_number}
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-text max-w-xs truncate" title={item.subject}>
                        {item.subject}
                      </td>
                      <td className="py-3.5 px-4 text-muted max-w-xs truncate">
                        {item.recipient_name}
                      </td>
                      <td className="py-3.5 px-4 text-muted">
                        {item.creator?.full_name || 'Staf Tata Usaha'}
                      </td>
                      <td className="py-3.5 px-4 text-muted tabular-nums whitespace-nowrap">
                        {formatDateIndo(item.creation_date)}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${badge.cls}`}
                        >
                          {BadgeIcon && <BadgeIcon className="w-3.5 h-3.5" />}
                          <span>{badge.label}</span>
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedLetter(item)}
                            className="px-3.5 py-1.5 rounded-full bg-btn-primary hover:bg-btn-primary-hover text-btn-primary-text text-xs font-semibold transition-colors cursor-pointer"
                          >
                            Periksa Naskah
                          </button>
                          <button
                            type="button"
                            aria-label={`Lihat pratinjau kop surat ${item.draft_number}`}
                            onClick={() => setPreviewLetterModal(item)}
                            className="p-2 text-muted hover:text-text rounded-full hover:bg-surface-raised cursor-pointer transition-colors"
                            title="Lihat Pratinjau Kop Surat Resmi"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Card View */}
          <div className="md:hidden divide-y divide-border">
            {paginatedList.map(item => {
              const badge = getStatusBadge(item.status);
              return (
                <div key={item.id} className="p-4 space-y-3 hover:bg-surface-raised/50 transition-colors">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono font-bold text-xs text-text bg-surface-raised border border-border px-3 py-1 rounded-full">
                      {item.reference_number || item.draft_number}
                    </span>
                    <span className={`px-3 py-1 rounded-full text-xs font-semibold ${badge.cls}`}>
                      {badge.label}
                    </span>
                  </div>

                  <div>
                    <div className="text-sm font-semibold text-text leading-snug">{item.subject}</div>
                    <div className="text-xs text-muted mt-1">
                      Pengaju: {item.creator?.full_name || 'Staf'} · {formatDateIndo(item.creation_date)}
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
                    <button
                      type="button"
                      onClick={() => setPreviewLetterModal(item)}
                      className="px-3.5 py-1.5 rounded-full bg-surface-raised border border-border text-text hover:bg-panel text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Kop</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedLetter(item)}
                      className="px-4 py-1.5 rounded-full bg-btn-primary hover:bg-btn-primary-hover text-btn-primary-text text-xs font-semibold cursor-pointer transition-colors"
                    >
                      Periksa Naskah
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Pagination */}
          <div className="p-4 border-t border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-muted">
            <div>
              Menampilkan{' '}
              <span className="font-semibold text-text">
                {currentList.length === 0 ? 0 : (currentPage - 1) * itemsPerPage + 1} -{' '}
                {Math.min(currentPage * itemsPerPage, currentList.length)}
              </span>{' '}
              dari <span className="font-semibold text-text">{currentList.length} pengajuan</span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Halaman sebelumnya"
                onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                disabled={currentPage <= 1}
                className="p-2 rounded-full bg-surface-raised border border-border text-text hover:bg-panel disabled:opacity-40 cursor-pointer transition-colors"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              {Array.from({ length: totalPages }, (_, i) => i + 1).map(p => (
                <button
                  type="button"
                  key={p}
                  aria-label={`Halaman ${p}`}
                  onClick={() => setCurrentPage(p)}
                  className={`w-8 h-8 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                    currentPage === p
                      ? 'bg-lime text-ink-fixed'
                      : 'bg-surface-raised border border-border text-text hover:bg-panel'
                  }`}
                >
                  {p}
                </button>
              ))}
              <button
                type="button"
                aria-label="Halaman berikutnya"
                onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                disabled={currentPage >= totalPages}
                className="p-2 rounded-full bg-surface-raised border border-border text-text hover:bg-panel disabled:opacity-40 cursor-pointer transition-colors"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Periksa Naskah Surat */}
      {selectedLetter && (
        <div
          className="fixed inset-0 z-50 bg-backdrop backdrop-blur-[2px] flex items-start sm:items-center justify-center p-3 sm:p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Pemeriksaan Naskah Dinas Pengajuan"
        >
          <div className="bg-surface border border-border rounded-[1.5rem] max-w-xl w-full p-4 sm:p-6 space-y-4 my-auto max-h-[92dvh] overflow-y-auto">
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-border">
              <div className="min-w-0">
                <span className="font-mono text-xs font-bold text-lilac-deep block truncate">
                  {selectedLetter.reference_number || selectedLetter.draft_number}
                </span>
                <h3 className="text-sm font-bold text-text mt-0.5">
                  Pemeriksaan Naskah Dinas Pengajuan
                </h3>
              </div>
              <button
                type="button"
                aria-label="Tutup modal pemeriksaan naskah"
                onClick={() => setSelectedLetter(null)}
                className="p-2 text-muted hover:text-text rounded-full hover:bg-surface-raised cursor-pointer transition-colors shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3.5 bg-surface-raised border border-border rounded-[1.25rem]">
              <WorkflowStepper status={selectedLetter.status} />
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-4 bg-surface-raised border border-border rounded-[1.25rem] space-y-1.5">
                <div>
                  <span className="text-muted">Pengaju:</span>{' '}
                  <strong className="text-text">{selectedLetter.creator?.full_name || 'Staf Sekolah'}</strong>
                </div>
                <div>
                  <span className="text-muted">Tujuan:</span>{' '}
                  <strong className="text-text">{selectedLetter.recipient_name}</strong>
                </div>
                <div>
                  <span className="text-muted">Perihal:</span>{' '}
                  <strong className="text-text">{selectedLetter.subject}</strong>
                </div>
              </div>

              <div>
                <span className="font-semibold text-text block mb-1.5">Isi Naskah Surat:</span>
                <div className="p-4 bg-surface-raised border border-border rounded-[1.25rem] max-h-48 overflow-y-auto whitespace-pre-line text-text leading-relaxed font-sans text-justify">
                  {selectedLetter.content}
                </div>
              </div>

              {selectedLetter.revision_notes && (
                <div className="p-3.5 bg-peach rounded-[1.25rem] text-peach-deep">
                  <span className="font-bold block">Catatan Revisi Sebelumnya:</span>
                  <p className="mt-0.5 text-text">{selectedLetter.revision_notes}</p>
                </div>
              )}

              {selectedLetter.rejection_notes && (
                <div className="p-3.5 bg-peach rounded-[1.25rem] text-peach-deep">
                  <span className="font-bold block">Alasan Penolakan:</span>
                  <p className="mt-0.5 text-text">{selectedLetter.rejection_notes}</p>
                </div>
              )}
            </div>

            {/* Modal Actions */}
            <div className="pt-3 border-t border-border flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPreviewLetterModal(selectedLetter)}
                  className="px-3.5 py-2 rounded-full bg-surface-raised border border-border text-text hover:bg-panel text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Lihat Kop Surat</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    try {
                      exportOfficialLetterToPDF(selectedLetter, getActiveSettings());
                      success(
                        `Surat resmi ${selectedLetter.reference_number || selectedLetter.draft_number} (.pdf) berhasil diunduh.`,
                        'Unduh PDF Selesai'
                      );
                    } catch (err: any) {
                      error(err.message || 'Gagal mengunduh surat resmi', 'Unduh Gagal');
                    }
                  }}
                  className="px-3.5 py-2 rounded-full bg-lime-soft text-lime-deep hover:bg-lime hover:text-ink-fixed text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Unduh PDF</span>
                </button>
              </div>

              {isActionablePending(selectedLetter.status) && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => setShowRejectModal(true)}
                    className="px-3.5 py-2 rounded-full bg-peach text-peach-deep hover:bg-[#b4531f] hover:text-white text-xs font-semibold cursor-pointer disabled:opacity-50 transition-colors"
                  >
                    Tolak
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => setShowRevisionModal(true)}
                    className="px-3.5 py-2 rounded-full bg-surface-raised border border-border text-text hover:bg-panel text-xs font-semibold cursor-pointer disabled:opacity-50 transition-colors"
                  >
                    Minta Revisi
                  </button>

                  {(selectedLetter.status === 'diajukan' || selectedLetter.status === 'diperiksa_tu') &&
                  user?.role === 'admin' ? (
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleReviewByTU(selectedLetter)}
                      className="px-4 py-2 rounded-full bg-btn-primary hover:bg-btn-primary-hover text-btn-primary-text text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-60 transition-colors"
                    >
                      <FileSearch className="w-3.5 h-3.5" />
                      <span>Verifikasi TU & Teruskan ke Kepsek</span>
                    </button>
                  ) : user?.role === 'principal' ? (
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => setApproveTarget(selectedLetter)}
                      className="px-4 py-2 rounded-full bg-lime hover:opacity-90 text-ink-fixed text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60 transition-colors"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Sahkan & Setujui</span>
                    </button>
                  ) : (
                    <span className="px-3.5 py-2 rounded-full bg-peach text-peach-deep text-xs font-semibold">
                      Menunggu Pengesahan Kepala Sekolah
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Confirm Approve Dialog */}
      <ConfirmDialog
        isOpen={Boolean(approveTarget)}
        title="Sahkan & Setujui Surat Keluar?"
        description={`Anda akan mengesahkan naskah dinas "${approveTarget?.subject || ''}" (${approveTarget?.draft_number || ''}) dengan otoritas Kepala Sekolah.`}
        warningText="Setelah disetujui, Tata Usaha dapat menerbitkan nomor surat keluar resmi dan dokumen siap dikirim/dicetak."
        confirmLabel="Ya, Sahkan Surat"
        variant="primary"
        loading={submitting}
        onConfirm={handleConfirmApprove}
        onCancel={() => setApproveTarget(null)}
      />

      {/* Sub-Modal: Minta Revisi */}
      {showRevisionModal && selectedLetter && (
        <div
          className="fixed inset-0 z-50 bg-backdrop backdrop-blur-[2px] flex items-start sm:items-center justify-center p-3 sm:p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Kembalikan untuk Perbaikan"
        >
          <div className="bg-surface border border-border rounded-[1.5rem] max-w-md w-full p-4 sm:p-6 space-y-4 my-auto max-h-[92dvh] overflow-y-auto">
            <h3 className="text-sm font-bold text-text flex items-center gap-2">
              <span className="w-8 h-8 rounded-full bg-peach text-peach-deep flex items-center justify-center shrink-0">
                <RotateCcw className="w-4 h-4" />
              </span>
              <span>Kembalikan untuk Perbaikan (Revisi)</span>
            </h3>
            <p className="text-xs text-muted">
              Tuliskan instruksi perbaikan untuk draf surat nomor {selectedLetter.draft_number}:
            </p>
            <form onSubmit={handleSendRevision} className="space-y-4">
              <textarea
                rows={4}
                required
                placeholder="Contoh: Lampirkan rincian anggaran kegiatan dan perbaiki penulisan hari/tanggal..."
                value={revisionNotes}
                onChange={e => setRevisionNotes(e.target.value)}
                className="w-full p-3.5 text-xs rounded-[1rem] bg-surface-raised text-text placeholder:text-muted/70 border border-border focus:bg-surface focus:outline-none focus:border-lilac-deep transition-colors"
              />
              <div className="flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setShowRevisionModal(false)}
                  className="px-4 py-2 rounded-full bg-surface-raised border border-border text-text text-xs font-semibold hover:bg-panel cursor-pointer disabled:opacity-50 transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-full bg-btn-primary hover:bg-btn-primary-hover text-btn-primary-text text-xs font-semibold cursor-pointer disabled:opacity-60 transition-colors"
                >
                  {submitting ? 'Mengirim...' : 'Kirim Catatan Revisi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Sub-Modal: Tolak Pengajuan */}
      {showRejectModal && selectedLetter && (
        <div
          className="fixed inset-0 z-50 bg-backdrop backdrop-blur-[2px] flex items-start sm:items-center justify-center p-3 sm:p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Tolak Pengajuan Surat Keluar"
        >
          <div className="bg-surface border border-border rounded-[1.5rem] max-w-md w-full p-4 sm:p-6 space-y-4 my-auto max-h-[92dvh] overflow-y-auto">
            <h3 className="text-sm font-bold text-text flex items-center gap-2">
              <span className="w-8 h-8 rounded-full bg-peach text-peach-deep flex items-center justify-center shrink-0">
                <Ban className="w-4 h-4" />
              </span>
              <span>Tolak Pengajuan Surat Keluar</span>
            </h3>
            <p className="text-xs text-muted">
              Berikan alasan penolakan untuk surat nomor {selectedLetter.draft_number}. Pengajuan yang ditolak tidak dapat dilanjutkan ke penomoran resmi.
            </p>
            <form onSubmit={handleSendRejection} className="space-y-4">
              <textarea
                rows={4}
                required
                placeholder="Contoh: Agenda kegiatan ini telah dialihkan ke semester genap sesuai hasil rapat dewan guru..."
                value={rejectionNotes}
                onChange={e => setRejectionNotes(e.target.value)}
                className="w-full p-3.5 text-xs rounded-[1rem] bg-surface-raised text-text placeholder:text-muted/70 border border-border focus:bg-surface focus:outline-none focus:border-lilac-deep transition-colors"
              />
              <div className="flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setShowRejectModal(false)}
                  className="px-4 py-2 rounded-full bg-surface-raised border border-border text-text text-xs font-semibold hover:bg-panel cursor-pointer disabled:opacity-50 transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-full bg-[#b4531f] hover:bg-[#994318] text-white text-xs font-semibold cursor-pointer disabled:opacity-60 transition-colors"
                >
                  {submitting ? 'Memproses...' : 'Konfirmasi Penolakan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Kop Surat Preview Modal */}
      {previewLetterModal && (
        <LetterPreviewModal
          letter={previewLetterModal}
          settings={getActiveSettings()}
          onClose={() => setPreviewLetterModal(null)}
        />
      )}
    </div>
  );
};
