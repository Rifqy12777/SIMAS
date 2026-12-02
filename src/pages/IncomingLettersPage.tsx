import React, { useState, useEffect } from 'react';
import { useAuth, triggerBadgeRefresh } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api } from '../services/api';
import { IncomingLetter, LetterType, User, IncomingStatus, Urgency, SchoolSettings } from '../types';
import { formatDateIndo } from '../utils/formatters';
import { useDebounce } from '../hooks/useDebounce';
import { TableSkeleton, CardListSkeleton } from '../components/common/SkeletonLoaders';
import { EmptyState } from '../components/common/EmptyState';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { HelperTooltip } from '../components/common/HelperTooltip';
import { FileAttachmentField } from '../components/common/FileAttachmentField';
import {
  downloadIncomingLetterFile,
  exportIncomingLettersToExcel,
  exportIncomingLettersToPDF
} from '../utils/exportUtils';
import {
  Plus,
  Search,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  X,
  FileText,
  Eye,
  Pencil,
  GitBranch,
  Trash2,
  Download,
  RotateCcw,
  Paperclip
} from 'lucide-react';

interface IncomingLettersPageProps {
  onNavigateToDisposition?: (incomingLetterId: string) => void;
}

export const IncomingLettersPage: React.FC<IncomingLettersPageProps> = () => {
  const { user } = useAuth();
  const { success, warning, error } = useToast();

  const [letters, setLetters] = useState<IncomingLetter[]>([]);
  const [letterTypes, setLetterTypes] = useState<LetterType[]>([]);
  const [usersList, setUsersList] = useState<User[]>([]);
  const [settings, setSettings] = useState<SchoolSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Filters
  const [statusFilter, setStatusFilter] = useState('all');
  const [urgencyFilter, setUrgencyFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearch = useDebounce(searchQuery, 300);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 6;

  // Modals
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedLetter, setSelectedLetter] = useState<IncomingLetter | null>(null);
  const [editingLetter, setEditingLetter] = useState<IncomingLetter | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; agendaNum: string } | null>(null);
  const [showDispositionModal, setShowDispositionModal] = useState(false);
  const [targetLetterForDisp, setTargetLetterForDisp] = useState<IncomingLetter | null>(null);

  // Form State for Incoming Letter
  const [formData, setFormData] = useState({
    letter_number: '',
    letter_date: new Date().toISOString().split('T')[0],
    received_date: new Date().toISOString().split('T')[0],
    sender_name: '',
    sender_organization: '',
    sender_address: '',
    subject: '',
    letter_type_id: '',
    urgency: 'biasa' as Urgency,
    summary: '',
    internal_notes: '',
    file_path: '',
    file_name: '',
    file_size: 0,
    mime_type: ''
  });

  // Form State for Quick Disposition
  const [dispFormData, setDispFormData] = useState({
    instruction: '',
    priority: 'biasa' as Urgency,
    deadline: '',
    recipient_ids: [] as string[]
  });

  const loadData = async () => {
    try {
      setLoading(true);
      const [lettersData, typesData, usersData, settingsData] = await Promise.all([
        api.getIncomingLetters(),
        api.getLetterTypes(),
        api.getUsers(),
        api.getSchoolSettings().catch(() => null)
      ]);
      setLetters(lettersData);
      setLetterTypes(typesData);
      setUsersList(usersData);
      if (settingsData) setSettings(settingsData);
      if (typesData.length > 0 && !formData.letter_type_id) {
        setFormData(prev => ({ ...prev, letter_type_id: typesData[0].id }));
      }
    } catch (err: any) {
      console.error(err);
      error(err.message || 'Gagal memuat data surat masuk', 'Kesalahan Sistem');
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

  const hasActiveFilter =
    statusFilter !== 'all' ||
    urgencyFilter !== 'all' ||
    typeFilter !== 'all' ||
    dateFrom !== '' ||
    dateTo !== '' ||
    searchQuery.trim() !== '';

  const resetFilters = () => {
    setStatusFilter('all');
    setUrgencyFilter('all');
    setTypeFilter('all');
    setDateFrom('');
    setDateTo('');
    setSearchQuery('');
    setCurrentPage(1);
  };

  // Filter letters locally with debounced search
  const filteredLetters = letters.filter(letter => {
    if (statusFilter !== 'all' && letter.status !== statusFilter) return false;
    if (urgencyFilter !== 'all' && letter.urgency !== urgencyFilter) return false;
    if (typeFilter !== 'all' && letter.letter_type_id !== typeFilter) return false;

    const targetDate = letter.received_date || letter.letter_date;
    if (dateFrom && targetDate < dateFrom) return false;
    if (dateTo && targetDate > dateTo) return false;

    if (debouncedSearch.trim() !== '') {
      const q = debouncedSearch.toLowerCase();
      const matchSubj = letter.subject?.toLowerCase().includes(q);
      const matchNum = letter.letter_number?.toLowerCase().includes(q);
      const matchAgd = letter.agenda_number?.toLowerCase().includes(q);
      const matchSender = letter.sender_name?.toLowerCase().includes(q);
      if (!matchSubj && !matchNum && !matchAgd && !matchSender) return false;
    }
    return true;
  });

  const totalPages = Math.max(1, Math.ceil(filteredLetters.length / itemsPerPage));
  const paginatedLetters = filteredLetters.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const getStatusBadge = (status: IncomingStatus) => {
    switch (status) {
      case 'baru_diterima':
        return {
          label: 'Baru Diterima',
          cls: 'bg-sky text-sky-deep',
          nextStep: 'Registrasi buku agenda'
        };
      case 'menunggu_disposisi':
        return {
          label: 'Menunggu Disposisi',
          cls: 'bg-peach text-peach-deep',
          nextStep: 'Perlu arahan Kepala Sekolah'
        };
      case 'didisposisikan':
        return {
          label: 'Didisposisikan',
          cls: 'bg-lilac text-lilac-deep',
          nextStep: 'Diteruskan ke staf pelaksana'
        };
      case 'sedang_ditindaklanjuti':
        return {
          label: 'Ditindaklanjuti',
          cls: 'bg-sky text-sky-deep',
          nextStep: 'Dalam proses pelaksanaan'
        };
      case 'selesai':
        return {
          label: 'Selesai',
          cls: 'bg-lime-soft text-lime-deep',
          nextStep: 'Tindak lanjut tuntas'
        };
      case 'diarsipkan':
        return {
          label: 'Diarsipkan',
          cls: 'bg-surface-raised border border-border text-text',
          nextStep: 'Tersimpan dalam arsip'
        };
      default:
        return {
          label: String(status).replace(/_/g, ' '),
          cls: 'bg-surface-raised border border-border text-text',
          nextStep: '-'
        };
    }
  };

  const getDefaultSettings = (): SchoolSettings =>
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

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.letter_number || !formData.sender_name || !formData.subject) {
      warning('Mohon lengkapi formulir surat masuk (Nomor, Pengirim, dan Perihal)', 'Form Belum Lengkap');
      return;
    }

    try {
      setSubmitting(true);
      const newLetter = await api.createIncomingLetter({
        ...formData,
        recorded_by: user?.id || 'u-admin-01',
        letter_type_id: formData.letter_type_id || letterTypes[0]?.id || ''
      });

      success(`Surat masuk berhasil dicatat dengan No. Agenda ${newLetter.agenda_number}.`, 'Surat Masuk Tersimpan');
      setShowCreateModal(false);
      setFormData({
        letter_number: '',
        letter_date: new Date().toISOString().split('T')[0],
        received_date: new Date().toISOString().split('T')[0],
        sender_name: '',
        sender_organization: '',
        sender_address: '',
        subject: '',
        letter_type_id: letterTypes[0]?.id || '',
        urgency: 'biasa',
        summary: '',
        internal_notes: '',
        file_path: '',
        file_name: '',
        file_size: 0,
        mime_type: ''
      });
      triggerBadgeRefresh();
      await loadData();
    } catch (err: any) {
      error(err.message || 'Gagal menyimpan surat masuk', 'Gagal Simpan');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    try {
      setDeleting(true);
      await api.deleteIncomingLetter(deleteTarget.id);
      success(`Surat masuk ${deleteTarget.agendaNum} telah dihapus dari sistem.`, 'Surat Dihapus');
      if (selectedLetter?.id === deleteTarget.id) {
        setSelectedLetter(null);
      }
      setDeleteTarget(null);
      triggerBadgeRefresh();
      await loadData();
    } catch (err: any) {
      error(err.message || 'Gagal menghapus surat masuk', 'Kesalahan');
    } finally {
      setDeleting(false);
    }
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingLetter) return;
    try {
      setSubmitting(true);
      await api.updateIncomingLetter(editingLetter.id, editingLetter);
      success(`Data surat masuk ${editingLetter.agenda_number} berhasil diperbarui.`, 'Perubahan Tersimpan');
      if (selectedLetter?.id === editingLetter.id) {
        setSelectedLetter(editingLetter);
      }
      setEditingLetter(null);
      triggerBadgeRefresh();
      await loadData();
    } catch (err: any) {
      error(err.message || 'Gagal menyimpan pembaruan surat masuk', 'Gagal Simpan');
    } finally {
      setSubmitting(false);
    }
  };

  const openDispositionForLetter = (letter: IncomingLetter) => {
    setTargetLetterForDisp(letter);
    setDispFormData({
      instruction: `Harap tindak lanjuti surat dari ${letter.sender_name} perihal: ${letter.subject}.`,
      priority: letter.urgency || 'biasa',
      deadline: '',
      recipient_ids: []
    });
    setSelectedLetter(null);
    setShowDispositionModal(true);
  };

  const handleCreateDispositionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetLetterForDisp) return;
    if (dispFormData.recipient_ids.length === 0) {
      warning('Pilih minimal 1 orang penerima disposisi!', 'Penerima Belum Dipilih');
      return;
    }
    if (!dispFormData.instruction.trim()) {
      warning('Isi instruksi disposisi Kepala Sekolah!', 'Instruksi Kosong');
      return;
    }

    try {
      setSubmitting(true);
      await api.createDisposition(targetLetterForDisp.id, {
        instruction: dispFormData.instruction,
        priority: dispFormData.priority,
        deadline: dispFormData.deadline || null,
        recipient_ids: dispFormData.recipient_ids,
        sender_id: user?.id || 'u-principal-01'
      });

      success('Lembar disposisi resmi berhasil diterbitkan dan diteruskan ke staf.', 'Disposisi Diterbitkan');
      setShowDispositionModal(false);
      setTargetLetterForDisp(null);
      triggerBadgeRefresh();
      await loadData();
    } catch (err: any) {
      error(err.message || 'Gagal menerbitkan disposisi', 'Gagal Disposisi');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadLetterFile = (letter: IncomingLetter) => {
    try {
      downloadIncomingLetterFile(letter, getDefaultSettings());
      success(`Berkas digital surat ${letter.agenda_number} berhasil diunduh.`, 'Unduh Selesai');
    } catch (err: any) {
      error(err.message || 'Gagal mengunduh berkas surat', 'Unduh Gagal');
    }
  };

  const handleExportExcel = () => {
    try {
      const target = filteredLetters.length > 0 ? filteredLetters : letters;
      const schoolName = settings?.school_name || 'SMK NEGERI 46 JAKARTA';
      exportIncomingLettersToExcel(target, schoolName);
      success('Buku agenda surat masuk (.xlsx) berhasil diunduh.', 'Ekspor Excel');
    } catch (err: any) {
      error(err.message || 'Gagal ekspor ke Excel', 'Ekspor Gagal');
    }
  };

  const handleExportPDF = () => {
    try {
      const target = filteredLetters.length > 0 ? filteredLetters : letters;
      exportIncomingLettersToPDF(target, getDefaultSettings());
      success('Buku agenda surat masuk (.pdf) berhasil diunduh.', 'Ekspor PDF');
    } catch (err: any) {
      error(err.message || 'Gagal ekspor ke PDF', 'Ekspor Gagal');
    }
  };

  return (
    <div className="p-4 sm:p-6 lg:p-7 max-w-[1600px] mx-auto space-y-6">
      {/* Top Header: Title & Action Buttons */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-text tracking-tight">
            Surat Masuk
          </h1>
          <div className="flex flex-wrap items-center gap-2 mt-1">
            <p className="text-xs sm:text-sm text-muted">
              Catat surat yang diterima sekolah ke buku agenda dan teruskan ke pimpinan ({filteredLetters.length} dokumen).
            </p>
            <HelperTooltip
              term="Buku Agenda"
              explanation="Catatan resmi seluruh surat masuk sekolah dengan nomor urut otomatis (contoh: AGD/2026/0001) untuk memudahkan pelacakan."
            />
            <HelperTooltip
              term="Disposisi"
              explanation="Arahan tertulis Kepala Sekolah kepada wakil kepala sekolah atau guru/staf untuk menindaklanjuti isi surat masuk."
            />
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-surface border border-border hover:bg-btn-primary hover:text-btn-primary-text text-text text-xs font-semibold transition-colors cursor-pointer group"
            title="Ekspor rekapitulasi surat masuk format Excel (.xlsx)"
          >
            <Download className="w-3.5 h-3.5 text-lime-deep group-hover:text-btn-primary-text transition-colors" />
            <span>Ekspor Excel</span>
          </button>
          <button
            type="button"
            onClick={handleExportPDF}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-surface border border-border hover:bg-btn-primary hover:text-btn-primary-text text-text text-xs font-semibold transition-colors cursor-pointer"
            title="Ekspor buku agenda resmi format PDF"
          >
            <Download className="w-3.5 h-3.5" />
            <span>PDF Agenda</span>
          </button>
          {user?.role === 'admin' && (
            <button
              type="button"
              onClick={() => setShowCreateModal(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-btn-primary hover:bg-btn-primary-hover text-btn-primary-text text-xs font-semibold transition-colors cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Catat Surat Masuk</span>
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
              aria-label="Cari surat masuk"
              placeholder="Cari no. agenda, nomor surat, pengirim, atau perihal..."
              className="w-full pl-10 pr-4 py-2.5 text-xs text-text placeholder:text-muted rounded-full bg-surface-raised border border-border focus:bg-surface focus:outline-none focus:border-lilac-deep transition-colors"
            />
          </div>

          <div className="relative w-full sm:w-auto sm:min-w-[165px]">
            <select
              value={typeFilter}
              aria-label="Filter jenis surat"
              onChange={e => {
                setTypeFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full appearance-none pl-4 pr-9 py-2.5 text-xs rounded-full bg-surface-raised border border-border text-text font-semibold focus:bg-surface focus:outline-none focus:border-lilac-deep transition-colors cursor-pointer"
            >
              <option value="all">Semua Jenis Surat</option>
              {letterTypes.map(t => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-muted absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          <div className="relative w-full sm:w-auto sm:min-w-[165px]">
            <select
              value={statusFilter}
              aria-label="Filter status surat masuk"
              onChange={e => {
                setStatusFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full appearance-none pl-4 pr-9 py-2.5 text-xs rounded-full bg-surface-raised border border-border text-text font-semibold focus:bg-surface focus:outline-none focus:border-lilac-deep transition-colors cursor-pointer"
            >
              <option value="all">Semua Status</option>
              <option value="baru_diterima">Baru Diterima</option>
              <option value="menunggu_disposisi">Menunggu Disposisi</option>
              <option value="didisposisikan">Didisposisikan</option>
              <option value="sedang_ditindaklanjuti">Ditindaklanjuti</option>
              <option value="selesai">Selesai</option>
              <option value="diarsipkan">Diarsipkan</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-muted absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          <div className="relative w-full sm:w-auto sm:min-w-[145px]">
            <select
              value={urgencyFilter}
              aria-label="Filter tingkat urgensi"
              onChange={e => {
                setUrgencyFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full appearance-none pl-4 pr-9 py-2.5 text-xs rounded-full bg-surface-raised border border-border text-text font-semibold focus:bg-surface focus:outline-none focus:border-lilac-deep transition-colors cursor-pointer"
            >
              <option value="all">Semua Urgensi</option>
              <option value="biasa">Biasa</option>
              <option value="penting">Penting</option>
              <option value="segera">Segera</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-muted absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 pt-2.5 border-t border-border text-xs">
          <span className="text-muted font-semibold w-full sm:w-auto">Rentang Tanggal Diterima:</span>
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

      {/* Loading / Empty / List Content */}
      {loading ? (
        <>
          <div className="hidden md:block">
            <TableSkeleton rows={6} cols={6} />
          </div>
          <div className="md:hidden">
            <CardListSkeleton count={4} />
          </div>
        </>
      ) : paginatedLetters.length === 0 ? (
        <EmptyState
          icon={FileText}
          title={hasActiveFilter ? 'Tidak ada surat masuk yang cocok' : 'Belum ada surat masuk tercatat'}
          description={
            hasActiveFilter
              ? 'Coba ubah kata kunci pencarian, jenis surat, atau rentang tanggal yang Anda pilih.'
              : 'Seluruh surat resmi yang diterima sekolah akan tampil di sini beserta nomor agenda otomatis.'
          }
          actionLabel={
            hasActiveFilter
              ? 'Reset Filter'
              : user?.role === 'admin'
              ? 'Catat Surat Pertama'
              : undefined
          }
          onAction={
            hasActiveFilter
              ? resetFilters
              : user?.role === 'admin'
              ? () => setShowCreateModal(true)
              : undefined
          }
        />
      ) : (
        <div className="bg-surface border border-border rounded-[1.5rem] overflow-hidden">
          {/* DESKTOP & TABLET VIEW */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-surface-raised text-muted font-bold border-b border-border text-xs uppercase tracking-wider">
                  <th className="py-3.5 px-4 font-bold w-[17%]">No. Agenda</th>
                  <th className="py-3.5 px-4 font-bold w-[20%]">Pengirim</th>
                  <th className="py-3.5 px-4 font-bold">Perihal</th>
                  <th className="py-3.5 px-4 font-bold w-[14%]">Tgl Diterima</th>
                  <th className="py-3.5 px-4 font-bold w-[15%]">Status</th>
                  <th className="py-3.5 px-4 font-bold text-center w-[15%]">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {paginatedLetters.map(l => {
                  const badge = getStatusBadge(l.status);
                  return (
                    <tr key={l.id} className="hover:bg-surface-raised transition-colors group">
                      {/* 1. Nomor Agenda & Nomor Asal */}
                      <td className="py-3.5 px-4 align-top">
                        <div className="font-mono font-bold text-text text-xs">
                          {l.agenda_number}
                        </div>
                        <div
                          className="text-xs text-muted font-mono mt-0.5 truncate max-w-[165px]"
                          title={l.letter_number}
                        >
                          {l.letter_number}
                        </div>
                      </td>

                      {/* 2. Pengirim & Instansi */}
                      <td className="py-3.5 px-4 align-top">
                        <div className="font-bold text-text text-xs leading-snug">
                          {l.sender_name}
                        </div>
                        {l.sender_organization && l.sender_organization !== l.sender_name && (
                          <div className="text-xs text-muted mt-0.5 truncate max-w-[190px]">
                            {l.sender_organization}
                          </div>
                        )}
                      </td>

                      {/* 3. Perihal & Urgensi Tag */}
                      <td className="py-3.5 px-4 align-top">
                        <div className="flex items-start gap-1.5 flex-wrap">
                          {l.urgency !== 'biasa' && (
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-xs font-bold uppercase shrink-0 ${
                                l.urgency === 'segera'
                                  ? 'bg-peach text-peach-deep'
                                  : 'bg-lilac text-lilac-deep'
                              }`}
                            >
                              {l.urgency}
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => setSelectedLetter(l)}
                            className="text-left font-semibold text-text hover:text-lilac-deep transition-colors leading-relaxed cursor-pointer"
                          >
                            {l.subject}
                          </button>
                        </div>
                        {l.file_name && (
                          <div className="flex items-center gap-1 text-xs text-muted mt-1">
                            <Paperclip className="w-3.5 h-3.5 text-muted shrink-0" />
                            <span className="truncate max-w-[260px]">{l.file_name}</span>
                          </div>
                        )}
                      </td>

                      {/* 4. Tanggal Diterima */}
                      <td className="py-3.5 px-4 align-top text-text tabular-nums whitespace-nowrap">
                        <div className="font-semibold">{formatDateIndo(l.received_date)}</div>
                        <div className="text-xs text-muted mt-0.5">
                          Surat: {formatDateIndo(l.letter_date)}
                        </div>
                      </td>

                      {/* 5. Status */}
                      <td className="py-3.5 px-4 align-top whitespace-nowrap">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                      </td>

                      {/* 6. Aksi */}
                      <td className="py-3.5 px-4 align-top text-center whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedLetter(l)}
                            aria-label={`Lihat detail surat ${l.agenda_number}`}
                            className="p-2 text-sky-deep bg-sky hover:bg-btn-primary hover:text-btn-primary-text rounded-full transition-colors cursor-pointer"
                            title="Lihat Detail Lengkap Surat"
                          >
                            <Eye className="w-4 h-4" />
                          </button>

                          {(user?.role === 'principal' || user?.role === 'admin') && (
                            <button
                              type="button"
                              onClick={() => openDispositionForLetter(l)}
                              aria-label={`Terbitkan disposisi untuk surat ${l.agenda_number}`}
                              className="p-2 text-lilac-deep bg-lilac hover:bg-[#5b3fc4] hover:text-white rounded-full transition-colors cursor-pointer"
                              title="Terbitkan / Buat Disposisi"
                            >
                              <GitBranch className="w-4 h-4" />
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => handleDownloadLetterFile(l)}
                            aria-label={`Unduh berkas surat ${l.agenda_number}`}
                            className="p-2 text-lime-deep bg-lime-soft hover:bg-lime hover:text-ink-fixed rounded-full transition-colors cursor-pointer"
                            title="Unduh Berkas Surat"
                          >
                            <Download className="w-4 h-4" />
                          </button>

                          {user?.role === 'admin' && (
                            <>
                              <button
                                type="button"
                                onClick={() => setEditingLetter({ ...l })}
                                aria-label={`Edit surat ${l.agenda_number}`}
                                className="p-2 text-text bg-surface-raised border border-border hover:bg-btn-primary hover:text-btn-primary-text rounded-full transition-colors cursor-pointer"
                                title="Edit Data Surat"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget({ id: l.id, agendaNum: l.agenda_number })}
                                aria-label={`Hapus surat ${l.agenda_number}`}
                                className="p-2 text-peach-deep bg-peach hover:bg-[#b4531f] hover:text-white rounded-full transition-colors cursor-pointer"
                                title="Hapus Surat Masuk"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* SMARTPHONE / MOBILE CARD VIEW */}
          <div className="md:hidden divide-y divide-border">
            {paginatedLetters.map(l => {
              const badge = getStatusBadge(l.status);
              return (
                <div key={l.id} className="p-4 space-y-3 hover:bg-surface-raised transition-colors">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-xs text-text bg-surface-raised border border-border px-2.5 py-1 rounded-full">
                      {l.agenda_number}
                    </span>
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${badge.cls}`}>
                      {badge.label}
                    </span>
                  </div>

                  <div>
                    <div className="text-xs font-bold text-text">{l.sender_name}</div>
                    <div className="text-sm font-semibold text-text mt-1 leading-snug">
                      {l.subject}
                    </div>
                    <div className="text-xs text-muted mt-1 font-mono">
                      No: {l.letter_number} · Diterima: {formatDateIndo(l.received_date)}
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
                    <button
                      type="button"
                      onClick={() => handleDownloadLetterFile(l)}
                      className="px-3 py-1.5 rounded-full bg-surface-raised border border-border hover:bg-panel text-text text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <Download className="w-3.5 h-3.5 text-lime-deep" />
                      <span>Unduh</span>
                    </button>

                    {(user?.role === 'principal' || user?.role === 'admin') && (
                      <button
                        type="button"
                        onClick={() => openDispositionForLetter(l)}
                        className="px-3 py-1.5 rounded-full bg-lilac text-lilac-deep hover:bg-[#5b3fc4] hover:text-white text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        <GitBranch className="w-3.5 h-3.5" />
                        <span>Disposisi</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setSelectedLetter(l)}
                      className="px-3.5 py-1.5 rounded-full bg-btn-primary hover:bg-btn-primary-hover text-btn-primary-text text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Detail</span>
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
                {filteredLetters.length === 0 ? 0 : (currentPage - 1) * itemsPerPage + 1} -{' '}
                {Math.min(currentPage * itemsPerPage, filteredLetters.length)}
              </span>{' '}
              dari <span className="font-bold text-text">{filteredLetters.length} data surat</span>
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

      {/* Modal 1: Catat Surat Masuk Baru */}
      {showCreateModal && (
        <div
          className="fixed inset-0 z-50 bg-backdrop backdrop-blur-[2px] flex items-start sm:items-center justify-center p-3 sm:p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Catat Surat Masuk ke Buku Agenda"
        >
          <div className="bg-surface border border-border rounded-[1.5rem] max-w-xl w-full overflow-hidden my-auto max-h-[92dvh] flex flex-col">
            <div className="h-14 px-6 bg-surface-raised border-b border-border flex items-center justify-between shrink-0">
              <h3 className="text-sm font-bold text-text flex items-center gap-2">
                <span className="w-7 h-7 rounded-full bg-sky flex items-center justify-center">
                  <FileText className="w-4 h-4 text-sky-deep" />
                </span>
                Catat Surat Masuk ke Buku Agenda
              </h3>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                aria-label="Tutup form catat surat masuk"
                className="p-1.5 text-muted hover:text-text hover:bg-surface rounded-full cursor-pointer transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="p-6 space-y-4 text-xs max-h-[80vh] overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-text font-semibold mb-1.5">Nomor Surat Asal *</label>
                  <input
                    type="text"
                    required
                    placeholder="Contoh: 421.3/892/Disdik/2026"
                    value={formData.letter_number}
                    onChange={e => setFormData({ ...formData, letter_number: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-full bg-surface-raised border border-border text-text placeholder:text-muted focus:bg-surface focus:outline-none focus:border-lilac-deep transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-text font-semibold mb-1.5">Jenis / Klasifikasi Surat</label>
                  <select
                    value={formData.letter_type_id}
                    onChange={e => setFormData({ ...formData, letter_type_id: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-full bg-surface-raised border border-border text-text focus:bg-surface focus:outline-none focus:border-lilac-deep transition-colors"
                  >
                    {letterTypes.map(t => (
                      <option key={t.id} value={t.id}>
                        {t.name} ({t.code})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-text font-semibold mb-1.5">Tanggal Surat *</label>
                  <input
                    type="date"
                    required
                    value={formData.letter_date}
                    onChange={e => setFormData({ ...formData, letter_date: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-full bg-surface-raised border border-border text-text focus:bg-surface focus:outline-none focus:border-lilac-deep transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-text font-semibold mb-1.5">Tanggal Diterima Sekolah *</label>
                  <input
                    type="date"
                    required
                    value={formData.received_date}
                    onChange={e => setFormData({ ...formData, received_date: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-full bg-surface-raised border border-border text-text focus:bg-surface focus:outline-none focus:border-lilac-deep transition-colors"
                  />
                </div>
              </div>

              <div>
                <label className="block text-text font-semibold mb-1.5">Instansi / Pengirim Surat *</label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Dinas Pendidikan Provinsi DKI Jakarta"
                  value={formData.sender_name}
                  onChange={e => setFormData({ ...formData, sender_name: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-full bg-surface-raised border border-border text-text placeholder:text-muted focus:bg-surface focus:outline-none focus:border-lilac-deep transition-colors"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-text font-semibold mb-1.5">Unit / Bagian Pengirim</label>
                  <input
                    type="text"
                    placeholder="Contoh: Bidang Pembinaan SMK"
                    value={formData.sender_organization}
                    onChange={e => setFormData({ ...formData, sender_organization: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-full bg-surface-raised border border-border text-text placeholder:text-muted focus:bg-surface focus:outline-none focus:border-lilac-deep transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-text font-semibold mb-1.5">Tingkat Urgensi</label>
                  <select
                    value={formData.urgency}
                    onChange={e => setFormData({ ...formData, urgency: e.target.value as Urgency })}
                    className="w-full px-4 py-2.5 rounded-full bg-surface-raised border border-border text-text focus:bg-surface focus:outline-none focus:border-lilac-deep transition-colors"
                  >
                    <option value="biasa">Biasa</option>
                    <option value="penting">Penting</option>
                    <option value="segera">Segera / Mendesak</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-text font-semibold mb-1.5">Perihal Surat *</label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Undangan Rapat Evaluasi Kurikulum Merdeka"
                  value={formData.subject}
                  onChange={e => setFormData({ ...formData, subject: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-full bg-surface-raised border border-border text-text placeholder:text-muted focus:bg-surface focus:outline-none focus:border-lilac-deep transition-colors"
                />
              </div>

              <div>
                <label className="block text-text font-semibold mb-1.5">Ringkasan Isi Pokok Surat</label>
                <textarea
                  rows={2}
                  placeholder="Ringkasan isi surat..."
                  value={formData.summary}
                  onChange={e => setFormData({ ...formData, summary: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-[1rem] bg-surface-raised border border-border text-text placeholder:text-muted focus:bg-surface focus:outline-none focus:border-lilac-deep transition-colors"
                />
              </div>

              <FileAttachmentField
                label="Pindaian / Berkas Surat Masuk (Opsional)"
                fileName={formData.file_name}
                filePath={formData.file_path}
                fileSize={formData.file_size}
                onUploaded={res =>
                  setFormData(prev => ({
                    ...prev,
                    file_path: res.file_path,
                    file_name: res.file_name,
                    file_size: res.file_size,
                    mime_type: res.mime_type
                  }))
                }
                onClear={() =>
                  setFormData(prev => ({
                    ...prev,
                    file_path: '',
                    file_name: '',
                    file_size: 0,
                    mime_type: ''
                  }))
                }
              />

              <div>
                <label className="block text-text font-semibold mb-1.5">
                  Catatan Internal / Lokasi Fisik Arsip
                </label>
                <input
                  type="text"
                  placeholder="Contoh: Berkas fisik di Ordner Disdik 2026 Rak A2"
                  value={formData.internal_notes}
                  onChange={e => setFormData({ ...formData, internal_notes: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-full bg-surface-raised border border-border text-text placeholder:text-muted focus:bg-surface focus:outline-none focus:border-lilac-deep transition-colors"
                />
              </div>

              <div className="pt-3 border-t border-border flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  disabled={submitting}
                  className="px-4 py-2 rounded-full bg-surface-raised border border-border hover:bg-panel text-text font-semibold cursor-pointer disabled:opacity-50 transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-full bg-btn-primary hover:bg-btn-primary-hover text-btn-primary-text font-semibold cursor-pointer disabled:opacity-60 transition-colors"
                >
                  {submitting ? 'Menyimpan...' : 'Simpan & Terbitkan No. Agenda'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 2: Detail Surat Masuk */}
      {selectedLetter && (
        <div
          className="fixed inset-0 z-50 bg-backdrop backdrop-blur-[2px] flex items-start sm:items-center justify-center p-3 sm:p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Detail Surat Masuk"
        >
          <div className="bg-surface border border-border rounded-[1.5rem] max-w-2xl w-full p-4 sm:p-6 space-y-4 my-auto max-h-[92dvh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-bold px-3 py-1 rounded-full bg-sky text-sky-deep">
                  {selectedLetter.agenda_number}
                </span>
                <span className="text-sm font-bold text-text">Detail Surat Masuk</span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedLetter(null)}
                aria-label="Tutup detail surat masuk"
                className="p-1.5 text-muted hover:text-text hover:bg-surface-raised rounded-full cursor-pointer transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="bg-surface-raised border border-border p-4 rounded-[1.25rem] space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <span className="text-muted font-medium">Nomor Surat Asal:</span>
                  <span className="font-bold font-mono text-text">{selectedLetter.letter_number}</span>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <span className="text-muted font-medium">Pengirim:</span>
                  <span className="font-semibold text-text">
                    {selectedLetter.sender_name}{' '}
                    {selectedLetter.sender_organization && `(${selectedLetter.sender_organization})`}
                  </span>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <span className="text-muted font-medium">Tanggal Surat:</span>
                  <span className="text-text">{formatDateIndo(selectedLetter.letter_date)}</span>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <span className="text-muted font-medium">Tanggal Diterima Sekolah:</span>
                  <span className="text-text font-semibold">{formatDateIndo(selectedLetter.received_date)}</span>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <span className="text-muted font-medium">Tingkat Urgensi:</span>
                  <span className="uppercase font-bold text-text">{selectedLetter.urgency}</span>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <span className="text-muted font-medium">Status Administrasi:</span>
                  <span className={`px-2.5 py-0.5 rounded-full font-semibold ${getStatusBadge(selectedLetter.status).cls}`}>
                    {getStatusBadge(selectedLetter.status).label}
                  </span>
                </div>
                {selectedLetter.file_name && (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 pt-2 border-t border-border">
                    <span className="text-muted font-medium">Lampiran Digital:</span>
                    <span className="font-semibold text-lime-deep">{selectedLetter.file_name}</span>
                  </div>
                )}
              </div>

              <div>
                <h4 className="font-bold text-text mb-1">Perihal:</h4>
                <p className="text-text p-3.5 bg-surface-raised border border-border rounded-[1rem] font-semibold">
                  {selectedLetter.subject}
                </p>
              </div>

              {selectedLetter.summary && (
                <div>
                  <h4 className="font-bold text-text mb-1">Ringkasan Isi Pokok:</h4>
                  <p className="text-text leading-relaxed p-3.5 bg-surface-raised border border-border rounded-[1rem]">
                    {selectedLetter.summary}
                  </p>
                </div>
              )}

              {selectedLetter.internal_notes && (
                <div>
                  <h4 className="font-bold text-text mb-1">Catatan Fisik / Arsip:</h4>
                  <p className="text-peach-deep p-3 bg-peach rounded-[1rem] text-xs font-medium">
                    {selectedLetter.internal_notes}
                  </p>
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-border flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => handleDownloadLetterFile(selectedLetter)}
                className="px-4 py-2 rounded-full bg-surface-raised border border-border hover:bg-panel text-text text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Download className="w-4 h-4 text-lime-deep" />
                <span>Unduh Berkas Surat</span>
              </button>

              {(user?.role === 'principal' || user?.role === 'admin') && (
                <button
                  type="button"
                  onClick={() => openDispositionForLetter(selectedLetter)}
                  className="px-4 py-2 rounded-full bg-btn-primary hover:bg-btn-primary-hover text-btn-primary-text text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <GitBranch className="w-3.5 h-3.5" />
                  <span>Terbitkan Disposisi Digital</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal 3: Terbitkan Disposisi Digital untuk Surat Ini */}
      {showDispositionModal && targetLetterForDisp && (
        <div
          className="fixed inset-0 z-50 bg-backdrop backdrop-blur-[2px] flex items-start sm:items-center justify-center p-3 sm:p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Lembar Disposisi Kepala Sekolah"
        >
          <div className="bg-surface border border-border rounded-[1.5rem] max-w-lg w-full overflow-hidden my-auto max-h-[92dvh] flex flex-col">
            <div className="h-14 px-4 sm:px-6 bg-surface-raised border-b border-border flex items-center justify-between shrink-0">
              <h3 className="text-sm font-bold text-text flex items-center gap-2 min-w-0">
                <span className="w-7 h-7 rounded-full bg-lilac flex items-center justify-center shrink-0">
                  <GitBranch className="w-4 h-4 text-lilac-deep" />
                </span>
                <span className="truncate">Lembar Disposisi Kepala Sekolah</span>
              </h3>
              <button
                type="button"
                aria-label="Tutup form disposisi"
                onClick={() => {
                  setShowDispositionModal(false);
                  setTargetLetterForDisp(null);
                }}
                className="p-1.5 text-muted hover:text-text hover:bg-surface rounded-full cursor-pointer transition-colors shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateDispositionSubmit} className="p-4 sm:p-6 space-y-4 text-xs overflow-y-auto">
              <div className="p-3.5 bg-lilac rounded-[1.25rem] space-y-1">
                <div className="font-mono text-xs font-bold text-lilac-deep">
                  {targetLetterForDisp.agenda_number} · {targetLetterForDisp.letter_number}
                </div>
                <div className="font-semibold text-text">{targetLetterForDisp.subject}</div>
                <div className="text-muted text-xs">Pengirim: {targetLetterForDisp.sender_name}</div>
              </div>

              <div>
                <label className="block text-text font-semibold mb-1.5">
                  Pilih Staf Penerima Disposisi *
                </label>
                <div className="max-h-36 overflow-y-auto bg-surface-raised border border-border rounded-[1rem] divide-y divide-border p-1.5">
                  {usersList
                    .filter(u => u.role === 'staff' || u.role === 'admin')
                    .map(u => {
                      const isChecked = dispFormData.recipient_ids.includes(u.id);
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
                                setDispFormData({
                                  ...dispFormData,
                                  recipient_ids: [...dispFormData.recipient_ids, u.id]
                                });
                              } else {
                                setDispFormData({
                                  ...dispFormData,
                                  recipient_ids: dispFormData.recipient_ids.filter(id => id !== u.id)
                                });
                              }
                            }}
                            className="rounded accent-lilac-deep"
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
                  placeholder="Instruksi tindak lanjut surat..."
                  value={dispFormData.instruction}
                  onChange={e => setDispFormData({ ...dispFormData, instruction: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-[1rem] bg-surface-raised border border-border text-text placeholder:text-muted focus:bg-surface focus:outline-none focus:border-lilac-deep transition-colors"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-text font-semibold mb-1.5">Tingkat Prioritas</label>
                  <select
                    value={dispFormData.priority}
                    onChange={e => setDispFormData({ ...dispFormData, priority: e.target.value as Urgency })}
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
                    value={dispFormData.deadline}
                    onChange={e => setDispFormData({ ...dispFormData, deadline: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-full bg-surface-raised border border-border text-text focus:bg-surface focus:outline-none focus:border-lilac-deep transition-colors"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-border flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => {
                    setShowDispositionModal(false);
                    setTargetLetterForDisp(null);
                  }}
                  className="px-4 py-2 rounded-full bg-surface-raised border border-border hover:bg-panel text-text font-semibold cursor-pointer disabled:opacity-50 transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-full bg-btn-primary hover:bg-btn-primary-hover text-btn-primary-text font-semibold cursor-pointer disabled:opacity-60 transition-colors"
                >
                  {submitting ? 'Menerbitkan...' : 'Terbitkan & Kirim Notifikasi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 4: Edit Data Surat Masuk */}
      {editingLetter && (
        <div
          className="fixed inset-0 z-50 bg-backdrop backdrop-blur-[2px] flex items-start sm:items-center justify-center p-3 sm:p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Edit Data Surat Masuk"
        >
          <div className="bg-surface border border-border rounded-[1.5rem] max-w-xl w-full overflow-hidden my-auto max-h-[92dvh] flex flex-col">
            <div className="h-14 px-4 sm:px-6 bg-surface-raised border-b border-border flex items-center justify-between shrink-0">
              <h3 className="text-sm font-bold text-text flex items-center gap-2 min-w-0">
                <span className="w-7 h-7 rounded-full bg-peach flex items-center justify-center shrink-0">
                  <Pencil className="w-4 h-4 text-peach-deep" />
                </span>
                <span className="truncate">Edit Data Surat Masuk [{editingLetter.agenda_number}]</span>
              </h3>
              <button
                type="button"
                aria-label="Tutup form edit surat masuk"
                onClick={() => setEditingLetter(null)}
                className="p-1.5 text-muted hover:text-text hover:bg-surface rounded-full cursor-pointer transition-colors shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleEditSubmit} className="p-4 sm:p-6 space-y-4 text-xs overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-text font-semibold mb-1.5">Nomor Surat Asal *</label>
                  <input
                    type="text"
                    required
                    value={editingLetter.letter_number}
                    onChange={e => setEditingLetter({ ...editingLetter, letter_number: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-full bg-surface-raised border border-border text-text focus:bg-surface focus:outline-none focus:border-lilac-deep transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-text font-semibold mb-1.5">Jenis / Klasifikasi Surat</label>
                  <select
                    value={editingLetter.letter_type_id}
                    onChange={e => setEditingLetter({ ...editingLetter, letter_type_id: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-full bg-surface-raised border border-border text-text focus:bg-surface focus:outline-none focus:border-lilac-deep transition-colors"
                  >
                    {letterTypes.map(t => (
                      <option key={t.id} value={t.id}>
                        {t.name} ({t.code})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-text font-semibold mb-1.5">Tanggal Surat *</label>
                  <input
                    type="date"
                    required
                    value={editingLetter.letter_date}
                    onChange={e => setEditingLetter({ ...editingLetter, letter_date: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-full bg-surface-raised border border-border text-text focus:bg-surface focus:outline-none focus:border-lilac-deep transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-text font-semibold mb-1.5">Tanggal Diterima *</label>
                  <input
                    type="date"
                    required
                    value={editingLetter.received_date}
                    onChange={e => setEditingLetter({ ...editingLetter, received_date: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-full bg-surface-raised border border-border text-text focus:bg-surface focus:outline-none focus:border-lilac-deep transition-colors"
                  />
                </div>
              </div>

              <div>
                <label className="block text-text font-semibold mb-1.5">Pengirim / Instansi *</label>
                <input
                  type="text"
                  required
                  value={editingLetter.sender_name}
                  onChange={e => setEditingLetter({ ...editingLetter, sender_name: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-full bg-surface-raised border border-border text-text focus:bg-surface focus:outline-none focus:border-lilac-deep transition-colors"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-text font-semibold mb-1.5">Unit Pengirim</label>
                  <input
                    type="text"
                    value={editingLetter.sender_organization || ''}
                    onChange={e => setEditingLetter({ ...editingLetter, sender_organization: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-full bg-surface-raised border border-border text-text focus:bg-surface focus:outline-none focus:border-lilac-deep transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-text font-semibold mb-1.5">Tingkat Urgensi</label>
                  <select
                    value={editingLetter.urgency}
                    onChange={e => setEditingLetter({ ...editingLetter, urgency: e.target.value as Urgency })}
                    className="w-full px-4 py-2.5 rounded-full bg-surface-raised border border-border text-text focus:bg-surface focus:outline-none focus:border-lilac-deep transition-colors"
                  >
                    <option value="biasa">Biasa</option>
                    <option value="penting">Penting</option>
                    <option value="segera">Segera / Mendesak</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-text font-semibold mb-1.5">Status Administrasi</label>
                  <select
                    value={editingLetter.status}
                    onChange={e => setEditingLetter({ ...editingLetter, status: e.target.value as IncomingStatus })}
                    className="w-full px-4 py-2.5 rounded-full bg-surface-raised border border-border text-text focus:bg-surface focus:outline-none focus:border-lilac-deep transition-colors"
                  >
                    <option value="baru_diterima">Baru Diterima</option>
                    <option value="menunggu_disposisi">Menunggu Disposisi</option>
                    <option value="didisposisikan">Didisposisikan</option>
                    <option value="sedang_ditindaklanjuti">Sedang Ditindaklanjuti</option>
                    <option value="selesai">Selesai</option>
                    <option value="diarsipkan">Diarsipkan</option>
                  </select>
                </div>
                <div>
                  <label className="block text-text font-semibold mb-1.5">Lokasi Fisik Arsip</label>
                  <input
                    type="text"
                    value={editingLetter.internal_notes || ''}
                    onChange={e => setEditingLetter({ ...editingLetter, internal_notes: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-full bg-surface-raised border border-border text-text focus:bg-surface focus:outline-none focus:border-lilac-deep transition-colors"
                  />
                </div>
              </div>

              <div>
                <label className="block text-text font-semibold mb-1.5">Perihal Surat *</label>
                <input
                  type="text"
                  required
                  value={editingLetter.subject}
                  onChange={e => setEditingLetter({ ...editingLetter, subject: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-full bg-surface-raised border border-border text-text focus:bg-surface focus:outline-none focus:border-lilac-deep transition-colors"
                />
              </div>

              <div>
                <label className="block text-text font-semibold mb-1.5">Ringkasan Isi Pokok Surat</label>
                <textarea
                  rows={2}
                  value={editingLetter.summary || ''}
                  onChange={e => setEditingLetter({ ...editingLetter, summary: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-[1rem] bg-surface-raised border border-border text-text focus:bg-surface focus:outline-none focus:border-lilac-deep transition-colors"
                />
              </div>

              <FileAttachmentField
                label="Lampiran Berkas Digital"
                fileName={editingLetter.file_name}
                filePath={editingLetter.file_path}
                fileSize={editingLetter.file_size}
                onUploaded={res =>
                  setEditingLetter(prev =>
                    prev
                      ? {
                          ...prev,
                          file_path: res.file_path,
                          file_name: res.file_name,
                          file_size: res.file_size,
                          mime_type: res.mime_type
                        }
                      : null
                  )
                }
                onClear={() =>
                  setEditingLetter(prev =>
                    prev
                      ? {
                          ...prev,
                          file_path: '',
                          file_name: '',
                          file_size: 0,
                          mime_type: ''
                        }
                      : null
                  )
                }
              />

              <div className="pt-3 border-t border-border flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setEditingLetter(null)}
                  className="px-4 py-2 rounded-full bg-surface-raised border border-border hover:bg-panel text-text font-semibold cursor-pointer disabled:opacity-50 transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-full bg-btn-primary hover:bg-btn-primary-hover text-btn-primary-text font-semibold cursor-pointer disabled:opacity-60 transition-colors"
                >
                  {submitting ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 5: Konfirmasi Hapus Surat Masuk */}
      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        title="Hapus Surat Masuk"
        description={`Apakah Anda yakin ingin menghapus surat masuk nomor agenda ${deleteTarget?.agendaNum || ''}?`}
        warningText="Data surat yang dihapus akan hilang dari buku agenda digital sekolah dan tidak dapat dipulihkan kembali."
        confirmLabel="Ya, Hapus Surat"
        variant="danger"
        loading={deleting}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
