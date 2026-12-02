import React, { useState, useEffect } from 'react';
import { useAuth, triggerBadgeRefresh } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api } from '../services/api';
import { Disposition, IncomingLetter, User, Urgency, SchoolSettings } from '../types';
import { formatDateIndo } from '../utils/formatters';
import { useDebounce } from '../hooks/useDebounce';
import { exportDispositionSlipToPDF, exportDispositionsToExcel } from '../utils/exportUtils';
import { TableSkeleton, CardListSkeleton } from '../components/common/SkeletonLoaders';
import { EmptyState } from '../components/common/EmptyState';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { HelperTooltip } from '../components/common/HelperTooltip';
import { FileAttachmentField } from '../components/common/FileAttachmentField';
import {
  Plus,
  Search,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  X,
  FileCheck,
  CheckCircle2,
  Printer,
  MessageSquare,
  Download,
  Trash2,
  RotateCcw,
  GitBranch,
  Paperclip
} from 'lucide-react';

interface DispositionsPageProps {
  initialIncomingLetterId?: string | null;
}

export const DispositionsPage: React.FC<DispositionsPageProps> = ({ initialIncomingLetterId }) => {
  const { user } = useAuth();
  const { success, warning, error } = useToast();

  const [dispositions, setDispositions] = useState<Disposition[]>([]);
  const [incomingLetters, setIncomingLetters] = useState<IncomingLetter[]>([]);
  const [usersList, setUsersList] = useState<User[]>([]);
  const [settings, setSettings] = useState<SchoolSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; agendaNum: string } | null>(null);

  // Filters
  const [statusFilter, setStatusFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearch = useDebounce(searchQuery, 300);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 6;

  // Modals
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedDisposition, setSelectedDisposition] = useState<Disposition | null>(null);
  const [showPrintSlip, setShowPrintSlip] = useState(false);

  // Update Progress Form
  const [progressNote, setProgressNote] = useState('');
  const [progressAttachmentPath, setProgressAttachmentPath] = useState('');
  const [progressAttachmentName, setProgressAttachmentName] = useState('');
  const [markComplete, setMarkComplete] = useState(false);

  // Form State for creating disposition
  const [formData, setFormData] = useState({
    incoming_letter_id: initialIncomingLetterId || '',
    instruction: '',
    priority: 'biasa' as Urgency,
    deadline: '',
    recipient_ids: [] as string[]
  });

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

  const loadData = async () => {
    try {
      setLoading(true);
      const [dispData, incData, usersData, settingsData] = await Promise.all([
        api.getDispositions(),
        api.getIncomingLetters(),
        api.getUsers(),
        api.getSchoolSettings().catch(() => null)
      ]);
      setDispositions(dispData);
      setIncomingLetters(incData);
      setUsersList(usersData);
      if (settingsData) setSettings(settingsData);
      if (incData.length > 0 && !formData.incoming_letter_id) {
        setFormData(prev => ({ ...prev, incoming_letter_id: initialIncomingLetterId || incData[0].id }));
      }
    } catch (err: any) {
      console.error(err);
      error(err.message || 'Gagal memuat data disposisi', 'Kesalahan Sistem');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    setCurrentPage(1);
  }, [debouncedSearch]);

  useEffect(() => {
    if (initialIncomingLetterId && incomingLetters.length > 0) {
      setFormData(prev => ({ ...prev, incoming_letter_id: initialIncomingLetterId }));
      setShowCreateModal(true);
    }
  }, [initialIncomingLetterId, incomingLetters]);

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.incoming_letter_id) {
      warning('Pilih surat masuk yang akan didisposisikan!', 'Surat Belum Dipilih');
      return;
    }
    if (formData.recipient_ids.length === 0) {
      warning('Pilih minimal 1 orang staf penerima disposisi!', 'Penerima Belum Dipilih');
      return;
    }
    if (!formData.instruction.trim()) {
      warning('Tuliskan instruksi disposisi Kepala Sekolah!', 'Instruksi Kosong');
      return;
    }

    try {
      setSubmitting(true);
      await api.createDisposition(formData.incoming_letter_id, {
        instruction: formData.instruction,
        priority: formData.priority,
        deadline: formData.deadline || null,
        recipient_ids: formData.recipient_ids,
        sender_id: user?.id || 'u-principal-01'
      });

      success('Disposisi berhasil diterbitkan dan notifikasi telah dikirim ke staf penerima.', 'Disposisi Terbit');
      setShowCreateModal(false);
      setFormData({
        incoming_letter_id: incomingLetters[0]?.id || '',
        instruction: '',
        priority: 'biasa',
        deadline: '',
        recipient_ids: []
      });
      triggerBadgeRefresh();
      await loadData();
    } catch (err: any) {
      error(err.message || 'Gagal membuat disposisi', 'Kesalahan');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddProgress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDisposition) return;
    if (!progressNote.trim()) {
      warning('Tuliskan catatan progres atau laporan pelaksanaan tugas!', 'Catatan Kosong');
      return;
    }

    try {
      setSubmitting(true);
      const res = await api.addDispositionUpdate(selectedDisposition.id, {
        user_id: user?.id || 'u-staff-01',
        note: progressNote,
        attachment_path: progressAttachmentPath || undefined,
        is_completed: markComplete
      });

      success('Laporan tindak lanjut disposisi berhasil diperbarui.', 'Progres Tersimpan');
      setSelectedDisposition(res.disposition);
      setProgressNote('');
      setProgressAttachmentPath('');
      setProgressAttachmentName('');
      setMarkComplete(false);
      triggerBadgeRefresh();
      await loadData();
    } catch (err: any) {
      error(err.message || 'Gagal memperbarui progres disposisi', 'Kesalahan');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    try {
      setSubmitting(true);
      await api.deleteDisposition(deleteTarget.id);
      success(`Disposisi untuk surat ${deleteTarget.agendaNum} telah dihapus.`, 'Disposisi Dihapus');
      if (selectedDisposition?.id === deleteTarget.id) {
        setSelectedDisposition(null);
      }
      setDeleteTarget(null);
      triggerBadgeRefresh();
      await loadData();
    } catch (err: any) {
      error(err.message || 'Gagal menghapus disposisi', 'Kesalahan');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadSlip = (disp: Disposition) => {
    try {
      exportDispositionSlipToPDF(disp, getActiveSettings());
      success(
        `Lembar disposisi ${disp.incoming_letter?.agenda_number || disp.id} berhasil diunduh.`,
        'Unduh PDF Berhasil'
      );
    } catch (err: any) {
      error(err.message || 'Gagal mengunduh lembar disposisi', 'Unduh Gagal');
    }
  };

  const hasActiveFilter =
    statusFilter !== 'all' || dateFrom !== '' || dateTo !== '' || searchQuery.trim() !== '';

  const resetFilters = () => {
    setStatusFilter('all');
    setDateFrom('');
    setDateTo('');
    setSearchQuery('');
    setCurrentPage(1);
  };

  // Filter dispositions
  const filteredDispositions = dispositions.filter(d => {
    const isOverdue = d.deadline && new Date(d.deadline) < new Date() && d.status !== 'selesai';
    if (statusFilter === 'selesai' && d.status !== 'selesai') return false;
    if (statusFilter === 'dalam_proses' && d.status === 'selesai') return false;
    if (statusFilter === 'terlambat' && !isOverdue) return false;

    const targetDate = d.created_at ? d.created_at.slice(0, 10) : '';
    if (dateFrom && targetDate < dateFrom) return false;
    if (dateTo && targetDate > dateTo) return false;

    if (debouncedSearch.trim() !== '') {
      const q = debouncedSearch.toLowerCase();
      const matchInst = d.instruction?.toLowerCase().includes(q);
      const matchSubj = d.incoming_letter?.subject?.toLowerCase().includes(q);
      const matchSender = d.incoming_letter?.sender_name?.toLowerCase().includes(q);
      const matchAgd = d.incoming_letter?.agenda_number?.toLowerCase().includes(q);
      const matchRec = (d.recipients || []).some(r =>
        (r.user?.full_name || r.recipient_role || '').toLowerCase().includes(q)
      );
      if (!matchInst && !matchSubj && !matchSender && !matchAgd && !matchRec) return false;
    }
    return true;
  });

  const totalPages = Math.max(1, Math.ceil(filteredDispositions.length / itemsPerPage));
  const paginatedDispositions = filteredDispositions.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const activeSlipSettings = getActiveSettings();

  return (
    <div className="p-4 sm:p-6 lg:p-7 max-w-[1600px] mx-auto space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-text tracking-tight">
            Disposisi Surat Masuk
          </h1>
          <div className="flex flex-wrap items-center gap-2 mt-1">
            <p className="text-xs sm:text-sm text-muted">
              Teruskan arahan Kepala Sekolah kepada wakil/staf dan pantau penyelesaian tugas ({filteredDispositions.length} disposisi).
            </p>
            <HelperTooltip
              term="Disposisi"
              explanation="Instruksi resmi Kepala Sekolah mengenai tindak lanjut surat masuk, lengkap dengan staf pelaksana yang ditunjuk dan batas waktu."
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              try {
                const target = filteredDispositions.length > 0 ? filteredDispositions : dispositions;
                const schoolName = settings?.school_name || 'SMK NEGERI 46 JAKARTA';
                exportDispositionsToExcel(target, schoolName);
                success('Rekapitulasi lembar disposisi (.xlsx) berhasil diunduh.', 'Ekspor Selesai');
              } catch (err: any) {
                error(err.message || 'Gagal mengekspor lembar disposisi', 'Ekspor Gagal');
              }
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-surface border border-border hover:bg-surface-raised text-text text-xs font-semibold transition-colors cursor-pointer shrink-0"
            title="Ekspor seluruh lembar disposisi ke file Excel (.xlsx)"
          >
            <Download className="w-3.5 h-3.5 text-lime-deep transition-colors" />
            <span className="hidden sm:inline">Ekspor Excel</span>
          </button>
          {(user?.role === 'principal' || user?.role === 'admin') && (
            <button
              type="button"
              onClick={() => setShowCreateModal(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-btn-primary hover:bg-btn-primary-hover text-btn-primary-text text-xs font-semibold transition-colors cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Buat Lembar Disposisi</span>
            </button>
          )}
        </div>
      </div>

      {/* Filter & Search Strip */}
      <div className="bg-surface border border-border rounded-[1.5rem] p-4 sm:p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3">
          <div className="relative w-full sm:flex-1 sm:min-w-[220px]">
            <Search className="w-4 h-4 text-muted absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              aria-label="Cari disposisi"
              placeholder="Cari surat masuk, instruksi, atau penerima disposisi..."
              className="w-full pl-10 pr-4 py-2.5 text-xs text-text placeholder:text-muted/70 rounded-full bg-surface-raised border border-border focus:bg-surface focus:outline-none focus:border-lilac-deep transition-colors"
            />
          </div>

          <div className="relative w-full sm:w-auto sm:min-w-[180px]">
            <select
              value={statusFilter}
              aria-label="Filter status disposisi"
              onChange={e => {
                setStatusFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full appearance-none pl-4 pr-9 py-2.5 text-xs rounded-full bg-surface-raised border border-border text-text font-semibold focus:bg-surface focus:outline-none focus:border-lilac-deep transition-colors cursor-pointer"
            >
              <option value="all">Semua Status Disposisi</option>
              <option value="dalam_proses">Sedang Diproses</option>
              <option value="selesai">Selesai Dikerjakan</option>
              <option value="terlambat">Lewat Tenggat Waktu</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-muted absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 pt-2.5 border-t border-border text-xs">
          <span className="text-muted font-semibold w-full sm:w-auto">Tanggal Terbit Disposisi:</span>
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 w-full sm:w-auto">
            <input
              type="date"
              aria-label="Tanggal mulai"
              value={dateFrom}
              onChange={e => {
                setDateFrom(e.target.value);
                setCurrentPage(1);
              }}
              className="flex-1 min-w-[130px] sm:flex-none px-3.5 py-1.5 rounded-full bg-surface-raised border border-border text-xs text-text focus:bg-surface focus:outline-none focus:border-lilac-deep transition-colors"
            />
            <span className="text-muted">s.d.</span>
            <input
              type="date"
              aria-label="Tanggal selesai"
              value={dateTo}
              onChange={e => {
                setDateTo(e.target.value);
                setCurrentPage(1);
              }}
              className="flex-1 min-w-[130px] sm:flex-none px-3.5 py-1.5 rounded-full bg-surface-raised border border-border text-xs text-text focus:bg-surface focus:outline-none focus:border-lilac-deep transition-colors"
            />
          </div>

          {hasActiveFilter && (
            <button
              type="button"
              onClick={resetFilters}
              className="sm:ml-auto inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-surface-raised border border-border hover:bg-panel text-text text-xs font-semibold cursor-pointer transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Filter</span>
            </button>
          )}
        </div>
      </div>

      {/* Disposisi List */}
      {loading ? (
        <>
          <div className="hidden md:block">
            <TableSkeleton rows={6} cols={6} />
          </div>
          <div className="md:hidden">
            <CardListSkeleton count={4} />
          </div>
        </>
      ) : paginatedDispositions.length === 0 ? (
        <EmptyState
          icon={GitBranch}
          title={hasActiveFilter ? 'Tidak ada disposisi yang cocok' : 'Belum ada lembar disposisi'}
          description={
            hasActiveFilter
              ? 'Coba ubah status, kata kunci pencarian, atau rentang tanggal disposisi.'
              : user?.role === 'staff'
              ? 'Belum ada tugas disposisi yang ditugaskan kepada Anda saat ini.'
              : 'Buat lembar disposisi baru untuk meneruskan surat masuk kepada wakil kepala sekolah atau staf.'
          }
          actionLabel={
            hasActiveFilter
              ? 'Reset Filter'
              : user?.role === 'principal' || user?.role === 'admin'
              ? 'Buat Lembar Disposisi'
              : undefined
          }
          onAction={
            hasActiveFilter
              ? resetFilters
              : user?.role === 'principal' || user?.role === 'admin'
              ? () => setShowCreateModal(true)
              : undefined
          }
        />
      ) : (
        <div className="bg-surface border border-border rounded-[1.5rem] overflow-hidden">
          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-surface-raised text-muted font-bold border-b border-border uppercase tracking-wider">
                  <th className="py-3.5 px-4 font-bold">No. Agenda Surat Masuk</th>
                  <th className="py-3.5 px-4 font-bold">Perihal & Pengirim</th>
                  <th className="py-3.5 px-4 font-bold">Instruksi Pimpinan</th>
                  <th className="py-3.5 px-4 font-bold">Penerima Disposisi</th>
                  <th className="py-3.5 px-4 font-bold">Batas Waktu</th>
                  <th className="py-3.5 px-4 font-bold">Status</th>
                  <th className="py-3.5 px-4 font-bold text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {paginatedDispositions.map(d => {
                  const isOverdue = d.deadline && new Date(d.deadline) < new Date() && d.status !== 'selesai';
                  const agendaNum = d.incoming_letter?.agenda_number || 'AGD/2026/0000';
                  return (
                    <tr key={d.id} className="hover:bg-surface-raised/60 transition-colors">
                      <td className="py-3.5 px-4 font-mono font-bold text-text tabular-nums">
                        {agendaNum}
                      </td>
                      <td className="py-3.5 px-4 max-w-xs">
                        <div className="font-semibold text-text truncate" title={d.incoming_letter?.subject}>
                          {d.incoming_letter?.subject || 'Surat Masuk Dinas'}
                        </div>
                        <div className="text-xs text-muted truncate mt-0.5">
                          {d.incoming_letter?.sender_name}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-muted max-w-xs truncate" title={d.instruction}>
                        {d.instruction}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="space-y-0.5">
                          {(d.recipients || []).map((r, i) => (
                            <div key={i} className="flex items-center gap-1.5">
                              <span className="font-medium text-text">
                                {r.user?.full_name || r.recipient_role}
                              </span>
                              {r.status === 'selesai' && (
                                <CheckCircle2 className="w-3.5 h-3.5 text-lime-deep" />
                              )}
                            </div>
                          ))}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-muted tabular-nums whitespace-nowrap">
                        {d.deadline ? formatDateIndo(d.deadline) : 'Segera'}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {d.status === 'selesai' ? (
                          <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-lime-soft text-lime-deep">
                            Selesai
                          </span>
                        ) : isOverdue ? (
                          <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-peach text-peach-deep">
                            Terlambat
                          </span>
                        ) : (
                          <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-lilac text-lilac-deep">
                            Dalam Proses
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedDisposition(d)}
                            className="px-3 py-1.5 rounded-full bg-btn-primary hover:bg-btn-primary-hover text-btn-primary-text text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                            <span>Progres</span>
                          </button>
                          <button
                            type="button"
                            aria-label={`Pratinjau lembar disposisi ${agendaNum}`}
                            onClick={() => {
                              setSelectedDisposition(d);
                              setShowPrintSlip(true);
                            }}
                            className="p-2 text-muted hover:text-text rounded-full bg-surface-raised border border-border hover:bg-panel transition-colors cursor-pointer"
                            title="Pratinjau Lembar Disposisi"
                          >
                            <Printer className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Unduh PDF lembar disposisi ${agendaNum}`}
                            onClick={() => handleDownloadSlip(d)}
                            className="p-2 text-lime-deep rounded-full bg-lime-soft hover:bg-lime hover:text-ink-fixed transition-colors cursor-pointer"
                            title="Unduh PDF Lembar Disposisi"
                          >
                            <Download className="w-4 h-4" />
                          </button>
                          {(user?.role === 'admin' || user?.role === 'principal') && (
                            <button
                              type="button"
                              aria-label={`Hapus disposisi ${agendaNum}`}
                              onClick={() => setDeleteTarget({ id: d.id, agendaNum })}
                              className="p-2 text-peach-deep rounded-full bg-peach hover:bg-[#b4531f] hover:text-white transition-colors cursor-pointer"
                              title="Hapus Disposisi"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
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
            {paginatedDispositions.map(d => {
              const isOverdue = d.deadline && new Date(d.deadline) < new Date() && d.status !== 'selesai';
              const agendaNum = d.incoming_letter?.agenda_number || 'AGD/2026/0000';
              return (
                <div key={d.id} className="p-4 space-y-3 hover:bg-surface-raised/50 transition-colors">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-xs text-text bg-surface-raised border border-border px-2.5 py-1 rounded-full">
                      {agendaNum}
                    </span>
                    {d.status === 'selesai' ? (
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-lime-soft text-lime-deep">
                        Selesai
                      </span>
                    ) : isOverdue ? (
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-peach text-peach-deep">
                        Terlambat
                      </span>
                    ) : (
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-lilac text-lilac-deep">
                        Dalam Proses
                      </span>
                    )}
                  </div>

                  <div>
                    <div className="text-sm font-bold text-text leading-snug">
                      {d.incoming_letter?.subject || 'Surat Masuk Dinas'}
                    </div>
                    <p className="text-xs text-muted mt-1 line-clamp-2">{d.instruction}</p>
                    <div className="text-xs text-muted mt-1">
                      Batas waktu: {d.deadline ? formatDateIndo(d.deadline) : 'Segera'}
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
                    <button
                      type="button"
                      onClick={() => handleDownloadSlip(d)}
                      className="px-3 py-1.5 rounded-full bg-surface-raised border border-border hover:bg-panel text-text text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <Download className="w-3.5 h-3.5 text-lime-deep" />
                      <span>PDF</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedDisposition(d)}
                      className="px-3.5 py-1.5 rounded-full bg-btn-primary hover:bg-btn-primary-hover text-btn-primary-text text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>Progres</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Pagination Footer */}
          <div className="p-4 border-t border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-muted">
            <div>
              Menampilkan{' '}
              <span className="font-bold text-text">
                {filteredDispositions.length === 0 ? 0 : (currentPage - 1) * itemsPerPage + 1} -{' '}
                {Math.min(currentPage * itemsPerPage, filteredDispositions.length)}
              </span>{' '}
              dari <span className="font-bold text-text">{filteredDispositions.length} disposisi</span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Halaman sebelumnya"
                onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                disabled={currentPage <= 1}
                className="w-8 h-8 rounded-full flex items-center justify-center bg-surface-raised border border-border text-text hover:bg-panel disabled:opacity-40 cursor-pointer transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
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
                className="w-8 h-8 rounded-full flex items-center justify-center bg-surface-raised border border-border text-text hover:bg-panel disabled:opacity-40 cursor-pointer transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal 1: Buat Disposisi Baru */}
      {showCreateModal && (
        <div
          className="fixed inset-0 z-50 bg-backdrop backdrop-blur-[2px] flex items-start sm:items-center justify-center p-3 sm:p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Terbitkan Lembar Disposisi Kepala Sekolah"
        >
          <div className="bg-surface border border-border rounded-[1.5rem] max-w-lg w-full overflow-hidden my-auto max-h-[92dvh] flex flex-col">
            <div className="h-14 px-4 sm:px-6 bg-surface-raised border-b border-border flex items-center justify-between shrink-0">
              <h3 className="text-sm font-bold text-text flex items-center gap-2 min-w-0">
                <span className="w-7 h-7 rounded-full bg-lilac flex items-center justify-center shrink-0">
                  <FileCheck className="w-4 h-4 text-lilac-deep" />
                </span>
                <span className="truncate">Terbitkan Lembar Disposisi Kepala Sekolah</span>
              </h3>
              <button
                type="button"
                aria-label="Tutup modal disposisi"
                onClick={() => setShowCreateModal(false)}
                className="p-1.5 text-muted hover:text-text hover:bg-surface rounded-full cursor-pointer transition-colors shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="p-4 sm:p-6 space-y-4 text-xs overflow-y-auto">
              <div>
                <label className="block text-text font-semibold mb-1.5">Pilih Surat Masuk *</label>
                <select
                  value={formData.incoming_letter_id}
                  onChange={e => setFormData({ ...formData, incoming_letter_id: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-full bg-surface-raised border border-border text-text focus:bg-surface focus:outline-none focus:border-lilac-deep transition-colors"
                >
                  {incomingLetters.map(l => (
                    <option key={l.id} value={l.id}>
                      [{l.agenda_number}] {l.subject} - {l.sender_name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-text font-semibold mb-1.5">
                  Penerima Disposisi (Pilih Staf) *
                </label>
                <div className="max-h-36 overflow-y-auto bg-surface-raised border border-border rounded-[1rem] divide-y divide-border p-1.5">
                  {usersList
                    .filter(u => u.role === 'staff' || u.role === 'admin')
                    .map(u => {
                      const isChecked = formData.recipient_ids.includes(u.id);
                      return (
                        <label
                          key={u.id}
                          className="flex items-center gap-2.5 p-2 hover:bg-surface rounded-[0.75rem] cursor-pointer transition-colors"
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={e => {
                              if (e.target.checked) {
                                setFormData({
                                  ...formData,
                                  recipient_ids: [...formData.recipient_ids, u.id]
                                });
                              } else {
                                setFormData({
                                  ...formData,
                                  recipient_ids: formData.recipient_ids.filter(id => id !== u.id)
                                });
                              }
                            }}
                            className="rounded accent-lilac-deep text-lilac-deep focus:ring-lilac-deep"
                          />
                          <div>
                            <span className="font-semibold text-text block">{u.full_name}</span>
                            <span className="text-xs text-muted block">{u.department}</span>
                          </div>
                        </label>
                      );
                    })}
                </div>
              </div>

              <div>
                <label className="block text-text font-semibold mb-1.5">Instruksi Kepala Sekolah *</label>
                <textarea
                  rows={3}
                  required
                  placeholder="Contoh: Tindak lanjuti undangan rakor, siapkan materi paparan evaluasi dan hadir mewakili sekolah..."
                  value={formData.instruction}
                  onChange={e => setFormData({ ...formData, instruction: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-[1rem] bg-surface-raised border border-border text-text placeholder:text-muted/70 focus:bg-surface focus:outline-none focus:border-lilac-deep transition-colors"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-text font-semibold mb-1.5">Tingkat Prioritas</label>
                  <select
                    value={formData.priority}
                    onChange={e => setFormData({ ...formData, priority: e.target.value as Urgency })}
                    className="w-full px-4 py-2.5 rounded-full bg-surface-raised border border-border text-text focus:bg-surface focus:outline-none focus:border-lilac-deep transition-colors"
                  >
                    <option value="biasa">Biasa</option>
                    <option value="penting">Penting</option>
                    <option value="segera">Segera / Mendesak</option>
                  </select>
                </div>
                <div>
                  <label className="block text-text font-semibold mb-1.5">Batas Waktu (Deadline)</label>
                  <input
                    type="date"
                    value={formData.deadline}
                    onChange={e => setFormData({ ...formData, deadline: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-full bg-surface-raised border border-border text-text focus:bg-surface focus:outline-none focus:border-lilac-deep transition-colors"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-border flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 rounded-full bg-surface-raised border border-border hover:bg-panel text-text font-semibold cursor-pointer disabled:opacity-50 transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-full bg-btn-primary hover:bg-btn-primary-hover text-btn-primary-text font-semibold cursor-pointer disabled:opacity-60 transition-colors"
                >
                  {submitting ? 'Menerbitkan...' : 'Terbitkan Disposisi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 2: Detail Disposisi & Update Progres Tindak Lanjut */}
      {selectedDisposition && !showPrintSlip && (
        <div
          className="fixed inset-0 z-50 bg-backdrop backdrop-blur-[2px] flex items-start sm:items-center justify-center p-3 sm:p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Progres Tindak Lanjut Disposisi"
        >
          <div className="bg-surface border border-border rounded-[1.5rem] max-w-xl w-full p-4 sm:p-6 space-y-4 my-auto max-h-[92dvh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <div>
                <span className="font-mono text-xs font-bold text-sky-deep px-3 py-1 rounded-full bg-sky">
                  {selectedDisposition.incoming_letter?.agenda_number}
                </span>
                <h3 className="text-sm font-bold text-text mt-2">
                  Progres Tindak Lanjut Disposisi
                </h3>
              </div>
              <button
                type="button"
                aria-label="Tutup modal progres disposisi"
                onClick={() => setSelectedDisposition(null)}
                className="p-1.5 text-muted hover:text-text hover:bg-surface-raised rounded-full cursor-pointer transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-4 bg-surface-raised border border-border rounded-[1.25rem] space-y-1.5">
                <div>
                  <span className="text-muted">Perihal:</span>{' '}
                  <strong className="text-text">{selectedDisposition.incoming_letter?.subject}</strong>
                </div>
                <div>
                  <span className="text-muted">Pengirim:</span>{' '}
                  <strong className="text-text">{selectedDisposition.incoming_letter?.sender_name}</strong>
                </div>
                <div>
                  <span className="text-muted">Instruksi Kepala Sekolah:</span>
                  <p className="mt-1.5 font-medium text-text p-3 bg-surface border border-border rounded-[1rem]">
                    "{selectedDisposition.instruction}"
                  </p>
                </div>
              </div>

              {/* Riwayat Update Progres */}
              <div>
                <h4 className="font-bold text-text mb-2">Riwayat Catatan Progres:</h4>
                <div className="space-y-2 max-h-44 overflow-y-auto p-1">
                  {(selectedDisposition.updates || []).length === 0 ? (
                    <div className="p-3.5 bg-surface-raised border border-border text-muted rounded-[1rem] text-center text-xs">
                      Belum ada laporan tindak lanjut dari staf.
                    </div>
                  ) : (
                    selectedDisposition.updates.map((u, idx) => (
                      <div key={idx} className="p-3.5 rounded-[1rem] bg-surface-raised border border-border space-y-1.5">
                        <div className="flex items-center justify-between text-xs text-muted">
                          <span className="font-semibold text-text">{u.user?.full_name || 'Staf Penerima'}</span>
                          <span>{formatDateIndo(u.created_at)}</span>
                        </div>
                        <p className="text-text leading-snug">{u.note}</p>
                        {u.attachment_path && (
                          <a
                            href={u.attachment_path}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-semibold text-lilac-deep hover:underline"
                          >
                            <Paperclip className="w-3.5 h-3.5" />
                            <span>Lihat Bukti / Lampiran</span>
                          </a>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Form Tambah Progres */}
              <form onSubmit={handleAddProgress} className="pt-3 border-t border-border space-y-3">
                <div>
                  <label className="block font-semibold text-text mb-1.5">
                    Tambah Catatan Tindak Lanjut / Pelaksanaan Tugas:
                  </label>
                  <textarea
                    rows={2}
                    required
                    placeholder="Tuliskan keterangan penyelesaian tugas atau hasil koordinasi..."
                    value={progressNote}
                    onChange={e => setProgressNote(e.target.value)}
                    className="w-full p-3 rounded-[1rem] bg-surface-raised border border-border text-text placeholder:text-muted/70 focus:bg-surface focus:outline-none focus:border-lilac-deep transition-colors"
                  />
                </div>

                <FileAttachmentField
                  label="Lampiran Bukti Tindak Lanjut (Opsional)"
                  fileName={progressAttachmentName}
                  filePath={progressAttachmentPath}
                  onUploaded={res => {
                    setProgressAttachmentPath(res.file_path);
                    setProgressAttachmentName(res.file_name);
                  }}
                  onClear={() => {
                    setProgressAttachmentPath('');
                    setProgressAttachmentName('');
                  }}
                />

                <label className="flex items-center gap-2 cursor-pointer select-none text-text font-medium">
                  <input
                    type="checkbox"
                    checked={markComplete}
                    onChange={e => setMarkComplete(e.target.checked)}
                    className="rounded accent-lilac-deep text-lilac-deep focus:ring-lilac-deep"
                  />
                  <span>Tandai bahwa tugas disposisi ini telah selesai seluruhnya</span>
                </label>

                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowPrintSlip(true)}
                    className="px-4 py-2 rounded-full bg-surface-raised border border-border hover:bg-panel text-text text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Cetak Lembar Disposisi</span>
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-5 py-2 rounded-full bg-btn-primary hover:bg-btn-primary-hover text-btn-primary-text text-xs font-semibold cursor-pointer disabled:opacity-60 transition-colors"
                  >
                    {submitting ? 'Menyimpan...' : 'Simpan Progres'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Modal 3: Lembar Disposisi Resmi Siap Cetak */}
      {selectedDisposition && showPrintSlip && (
        <div
          className="fixed inset-0 z-50 bg-backdrop backdrop-blur-[2px] flex items-start sm:items-center justify-center p-3 sm:p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Pratinjau Lembar Disposisi Resmi"
        >
          <div className="bg-surface border border-border rounded-[1.5rem] max-w-2xl w-full p-4 sm:p-6 space-y-4 my-auto max-h-[92dvh] overflow-y-auto">
            <div className="flex flex-wrap items-center justify-between gap-2.5 pb-3 border-b border-border no-print">
              <h3 className="text-sm font-bold text-text">
                Lembar Disposisi Resmi Kepala Sekolah
              </h3>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleDownloadSlip(selectedDisposition)}
                  className="px-3.5 sm:px-4 py-1.5 rounded-full bg-lime hover:opacity-90 text-ink-fixed text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Unduh PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3.5 sm:px-4 py-1.5 rounded-full bg-btn-primary hover:bg-btn-primary-hover text-btn-primary-text text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Cetak</span>
                </button>
                <button
                  type="button"
                  aria-label="Tutup pratinjau lembar disposisi"
                  onClick={() => setShowPrintSlip(false)}
                  className="p-1.5 text-muted hover:text-text hover:bg-surface-raised rounded-full cursor-pointer transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Slip Paper View (Strict monochrome black-and-white per official document standard) */}
            <div className="p-4 sm:p-6 border-2 border-slate-900 rounded bg-white text-slate-900 text-xs space-y-4">
              <div className="text-center border-b-2 border-slate-900 pb-3">
                <h4 className="font-extrabold uppercase tracking-wide text-slate-900">
                  {activeSlipSettings.governing_body || 'PEMERINTAH PROVINSI DAERAH KHUSUS IBUKOTA JAKARTA'} ·{' '}
                  {activeSlipSettings.department || 'DINAS PENDIDIKAN'}
                </h4>
                <h3 className="text-base font-black uppercase text-black">
                  {activeSlipSettings.school_name}
                </h3>
                <p className="text-xs text-slate-900 font-semibold mt-0.5">
                  LEMBAR DISPOSISI RESMI KEPALA SEKOLAH
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 print:grid-cols-2 gap-3 border border-slate-400 p-3 bg-white">
                <div>
                  <span className="text-slate-700 block">Surat dari:</span>
                  <strong className="block text-black">{selectedDisposition.incoming_letter?.sender_name}</strong>
                </div>
                <div>
                  <span className="text-slate-700 block">Diterima Tanggal:</span>
                  <strong className="block text-black">{formatDateIndo(selectedDisposition.incoming_letter?.received_date)}</strong>
                </div>
                <div>
                  <span className="text-slate-700 block">Nomor Surat Asal:</span>
                  <strong className="block font-mono text-black">{selectedDisposition.incoming_letter?.letter_number}</strong>
                </div>
                <div>
                  <span className="text-slate-700 block">Nomor Agenda:</span>
                  <strong className="block font-mono text-black">
                    {selectedDisposition.incoming_letter?.agenda_number}
                  </strong>
                </div>
              </div>

              <div className="border border-slate-400 p-3">
                <span className="text-slate-700 block">Perihal:</span>
                <strong className="block text-black">{selectedDisposition.incoming_letter?.subject}</strong>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 print:grid-cols-2 gap-3 border border-slate-400 p-3">
                <div>
                  <span className="text-slate-700 block">Diteruskan Kepada Yth:</span>
                  <div className="mt-1 space-y-1 font-semibold text-black">
                    {(selectedDisposition.recipients || []).map((r, i) => (
                      <div key={i}>• {r.user?.full_name || r.recipient_role}</div>
                    ))}
                  </div>
                </div>
                <div>
                  <span className="text-slate-700 block">Sifat Disposisi:</span>
                  <strong className="block uppercase text-black">{selectedDisposition.priority}</strong>
                  <span className="text-slate-700 block mt-2">Batas Waktu:</span>
                  <strong className="text-black">{selectedDisposition.deadline ? formatDateIndo(selectedDisposition.deadline) : 'Segera'}</strong>
                </div>
              </div>

              <div className="border border-slate-400 p-3 min-h-[90px]">
                <span className="text-slate-700 block mb-1">Catatan / Instruksi Kepala Sekolah:</span>
                <p className="font-semibold text-black leading-relaxed whitespace-pre-line">
                  {selectedDisposition.instruction}
                </p>
              </div>

              <div className="flex justify-end pt-4">
                <div className="text-center w-full max-w-[240px] print:w-60 space-y-1 text-black">
                  <div className="text-xs">Kepala Sekolah,</div>
                  <div className="py-2">
                    <span className="text-xs font-bold text-black border border-slate-900 px-2 py-0.5 rounded bg-slate-100 block uppercase">
                      Tanda Tangan Digital Sah
                    </span>
                  </div>
                  <div className="font-bold underline uppercase">{activeSlipSettings.principal_name}</div>
                  <div className="text-xs font-mono">NIP. {activeSlipSettings.principal_nip}</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Konfirmasi Hapus Disposisi */}
      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        title="Hapus Lembar Disposisi"
        description={`Apakah Anda yakin ingin menghapus lembar disposisi untuk surat ${deleteTarget?.agendaNum || ''}?`}
        warningText="Catatan progres staf pada lembar disposisi ini juga akan terhapus dan tidak dapat dipulihkan."
        confirmLabel="Ya, Hapus Disposisi"
        variant="danger"
        loading={submitting}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
