import React, { useState, useEffect } from 'react';
import { useAuth, triggerBadgeRefresh } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api } from '../services/api';
import { OutgoingLetter, LetterType, SchoolSettings, OutgoingStatus, LetterTemplate } from '../types';
import { formatDateIndo } from '../utils/formatters';
import { useDebounce } from '../hooks/useDebounce';
import { LetterPreviewModal } from '../components/letters/LetterPreviewModal';
import { TableSkeleton, CardListSkeleton } from '../components/common/SkeletonLoaders';
import { EmptyState } from '../components/common/EmptyState';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { WorkflowStepper } from '../components/common/WorkflowStepper';
import { HelperTooltip } from '../components/common/HelperTooltip';
import { FileAttachmentField } from '../components/common/FileAttachmentField';
import {
  exportOfficialLetterToPDF,
  exportOfficialLetterToWord,
  exportOutgoingLettersToExcel,
  exportOutgoingLettersToPDF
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
  Send,
  FileCheck,
  Sparkles,
  ArrowRight,
  Download,
  Trash2,
  Pencil,
  RotateCcw,
  Ban,
  FileSearch,
  ShieldCheck,
  Paperclip
} from 'lucide-react';

export const OutgoingLettersPage: React.FC = () => {
  const { user } = useAuth();
  const { success, warning, error, info } = useToast();

  const [letters, setLetters] = useState<OutgoingLetter[]>([]);
  const [letterTypes, setLetterTypes] = useState<LetterType[]>([]);
  const [templates, setTemplates] = useState<LetterTemplate[]>([]);
  const [settings, setSettings] = useState<SchoolSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Filters
  const [typeFilter, setTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearch = useDebounce(searchQuery, 300);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 6;

  // Modals & Confirmation dialogs
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createStep, setCreateStep] = useState(1);
  const [previewLetter, setPreviewLetter] = useState<OutgoingLetter | null>(null);
  const [selectedDetailLetter, setSelectedDetailLetter] = useState<OutgoingLetter | null>(null);
  const [editingLetterId, setEditingLetterId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; num: string } | null>(null);
  const [issueTarget, setIssueTarget] = useState<{ id: string; subject: string; draftNum: string } | null>(null);

  // Form State for Multi-step creation
  const [formData, setFormData] = useState({
    letter_type_id: '',
    subject: '',
    urgency: 'Penting',
    enclosure: '1 (Satu) Lembar',
    signatory_title: 'Kepala SMK Negeri 46 Jakarta',
    recipient_name: '',
    recipient_organization: '',
    recipient_address: '',
    content: '',
    file_path: '',
    file_name: ''
  });

  const loadData = async () => {
    try {
      setLoading(true);
      const [lettersData, typesData, tmplData, settingsData] = await Promise.all([
        api.getOutgoingLetters(),
        api.getLetterTypes(),
        api.getLetterTemplates(),
        api.getSchoolSettings().catch(() => null)
      ]);
      setLetters(lettersData);
      setLetterTypes(typesData);
      setTemplates(tmplData);
      if (settingsData) setSettings(settingsData);
      if (typesData.length > 0 && !formData.letter_type_id) {
        setFormData(prev => ({ ...prev, letter_type_id: typesData[0].id }));
      }
    } catch (err: any) {
      console.error(err);
      error(err.message || 'Gagal memuat data surat keluar', 'Kesalahan Sistem');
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

  const handleApplyTemplate = (tmplId: string) => {
    const tmpl = templates.find(t => t.id === tmplId);
    if (!tmpl) return;

    let body = tmpl.body_template;
    Object.entries(tmpl.default_variables || {}).forEach(([k, v]) => {
      body = body.replaceAll(`{{${k}}}`, v);
    });

    const shortSchool =
      settings?.school_name.replace('SEKOLAH MENENGAH KEJURUAN NEGERI', 'SMK Negeri') ||
      'SMK Negeri 46 Jakarta';

    if (tmpl.id === 'tmpl-und-kjp') {
      setFormData(prev => ({
        ...prev,
        content: body,
        subject: 'Undangan',
        urgency: 'Penting',
        enclosure: '1 (Satu) Lembar',
        recipient_name: 'Orang Tua/Wali Murid',
        recipient_organization: shortSchool,
        recipient_address: 'Jakarta',
        signatory_title: `Kepala ${shortSchool}`
      }));
    } else {
      setFormData(prev => ({
        ...prev,
        content: body,
        subject: prev.subject || tmpl.name
      }));
    }
    info(`Template "${tmpl.name}" diterapkan ke dalam draf naskah dinas.`, 'Template Diterapkan');
  };

  const handleStartEdit = (letter: OutgoingLetter) => {
    setEditingLetterId(letter.id);
    setFormData({
      letter_type_id: letter.letter_type_id,
      subject: letter.subject,
      urgency: letter.urgency || 'Penting',
      enclosure: letter.enclosure || '1 (Satu) Lembar',
      signatory_title: letter.signatory_title || 'Kepala SMK Negeri 46 Jakarta',
      recipient_name: letter.recipient_name,
      recipient_organization: letter.recipient_organization || '',
      recipient_address: letter.recipient_address || '',
      content: letter.content,
      file_path: letter.file_path || '',
      file_name: letter.file_name || ''
    });
    setCreateStep(1);
    setShowCreateModal(true);
    setSelectedDetailLetter(null);
  };

  const handleDeleteDraftConfirm = async () => {
    if (!deleteTarget) return;
    try {
      setSubmitting(true);
      await api.deleteOutgoingLetter(deleteTarget.id);
      success(`Surat ${deleteTarget.num} telah dihapus dari sistem.`, 'Surat Dihapus');
      if (selectedDetailLetter?.id === deleteTarget.id) {
        setSelectedDetailLetter(null);
      }
      setDeleteTarget(null);
      triggerBadgeRefresh();
      await loadData();
    } catch (err: any) {
      error(err.message || 'Gagal menghapus surat', 'Kesalahan');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveDraft = async () => {
    if (!formData.subject || !formData.recipient_name) {
      warning('Lengkapi perihal dan nama penerima surat terlebih dahulu!', 'Data Belum Lengkap');
      return;
    }

    try {
      setSubmitting(true);
      if (editingLetterId) {
        await api.updateOutgoingLetter(editingLetterId, formData);
        success('Perubahan draf surat keluar berhasil disimpan.', 'Draf Diperbarui');
      } else {
        const created = await api.createOutgoingLetter({
          ...formData,
          creator_id: user?.id || 'u-staff-01',
          letter_type_id: formData.letter_type_id || letterTypes[0]?.id
        });
        success(`Draft surat ${created.draft_number} berhasil disimpan.`, 'Draft Tersimpan');
      }
      setShowCreateModal(false);
      setEditingLetterId(null);
      setCreateStep(1);
      resetForm();
      triggerBadgeRefresh();
      await loadData();
    } catch (err: any) {
      error(err.message || 'Gagal menyimpan draft', 'Kesalahan');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveAndSubmit = async () => {
    if (!formData.subject || !formData.recipient_name || !formData.content) {
      warning('Lengkapi perihal, nama penerima, dan isi surat!', 'Data Belum Lengkap');
      return;
    }

    try {
      setSubmitting(true);
      let letterId = editingLetterId;
      if (editingLetterId) {
        await api.updateOutgoingLetter(editingLetterId, formData);
      } else {
        const created = await api.createOutgoingLetter({
          ...formData,
          creator_id: user?.id || 'u-staff-01',
          letter_type_id: formData.letter_type_id || letterTypes[0]?.id
        });
        letterId = created.id;
      }
      if (letterId) {
        await api.submitOutgoingLetter(letterId);
      }
      success('Surat berhasil diajukan untuk pemeriksaan Tata Usaha.', 'Pengajuan Berhasil');
      setShowCreateModal(false);
      setEditingLetterId(null);
      setCreateStep(1);
      resetForm();
      triggerBadgeRefresh();
      await loadData();
    } catch (err: any) {
      error(err.message || 'Gagal mengajukan surat', 'Kesalahan');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitForReview = async (letterId: string, draftNum: string) => {
    try {
      setSubmitting(true);
      await api.submitOutgoingLetter(letterId);
      success(`Surat ${draftNum} diajukan untuk pemeriksaan Tata Usaha.`, 'Diajukan');
      triggerBadgeRefresh();
      await loadData();
    } catch (err: any) {
      error(err.message || 'Gagal mengajukan surat', 'Kesalahan');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmIssueNumber = async () => {
    if (!issueTarget) return;
    try {
      setSubmitting(true);
      const res = await api.issueOutgoingLetter(issueTarget.id, 'TU');
      success(`Nomor surat resmi ${res.reference_number} berhasil diterbitkan.`, 'Nomor Resmi Terbit');
      setIssueTarget(null);
      setSelectedDetailLetter(null);
      triggerBadgeRefresh();
      await loadData();
    } catch (err: any) {
      error(err.message || 'Gagal menerbitkan nomor surat', 'Kesalahan');
    } finally {
      setSubmitting(false);
    }
  };

  const getActiveSettings = (): SchoolSettings => {
    return (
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
      }
    );
  };

  const handleDownloadLetterPDF = (l: OutgoingLetter) => {
    try {
      exportOfficialLetterToPDF(l, getActiveSettings());
      success(`Surat resmi ${l.reference_number || l.draft_number} (.pdf) berhasil diunduh.`, 'Unduh PDF Selesai');
    } catch (err: any) {
      error(err.message || 'Gagal mengunduh surat resmi', 'Unduh Gagal');
    }
  };

  const handleDownloadLetterWord = (l: OutgoingLetter) => {
    try {
      exportOfficialLetterToWord(l, getActiveSettings());
      success(`Surat resmi ${l.reference_number || l.draft_number} (.doc) berhasil diunduh.`, 'Unduh Word Selesai');
    } catch (err: any) {
      error(err.message || 'Gagal mengunduh surat format Word', 'Unduh Gagal');
    }
  };

  const handleExportExcel = () => {
    try {
      const target = filteredLetters.length > 0 ? filteredLetters : letters;
      const schoolName = settings?.school_name || 'SMK NEGERI 46 JAKARTA';
      exportOutgoingLettersToExcel(target, schoolName);
      success('Buku agenda surat keluar (.xlsx) berhasil diunduh.', 'Ekspor Excel');
    } catch (err: any) {
      error(err.message || 'Gagal ekspor ke Excel', 'Ekspor Gagal');
    }
  };

  const handleExportPDF = () => {
    try {
      const target = filteredLetters.length > 0 ? filteredLetters : letters;
      exportOutgoingLettersToPDF(target, getActiveSettings());
      success('Buku agenda surat keluar (.pdf) berhasil diunduh.', 'Ekspor PDF');
    } catch (err: any) {
      error(err.message || 'Gagal ekspor ke PDF', 'Ekspor Gagal');
    }
  };

  const resetForm = () => {
    const shortSchool =
      settings?.school_name.replace('SEKOLAH MENENGAH KEJURUAN NEGERI', 'SMK Negeri') ||
      'SMK Negeri 46 Jakarta';
    setFormData({
      letter_type_id: letterTypes[0]?.id || '',
      subject: '',
      urgency: 'Penting',
      enclosure: '1 (Satu) Lembar',
      signatory_title: `Kepala ${shortSchool}`,
      recipient_name: '',
      recipient_organization: '',
      recipient_address: '',
      content: '',
      file_path: '',
      file_name: ''
    });
  };

  const getStatusBadge = (status: OutgoingStatus) => {
    switch (status) {
      case 'draft':
        return { label: 'Draft', cls: 'bg-surface-raised border border-border text-text', icon: null };
      case 'diajukan':
      case 'diperiksa_tu':
        return {
          label: 'Periksa TU',
          cls: 'bg-lilac text-lilac-deep',
          icon: FileSearch
        };
      case 'menunggu_persetujuan':
        return {
          label: 'Menunggu Kepsek',
          cls: 'bg-peach text-peach-deep',
          icon: ShieldCheck
        };
      case 'disetujui':
        return { label: 'Disetujui Kepsek', cls: 'bg-lime-soft text-lime-deep', icon: null };
      case 'perlu_revisi':
        return { label: 'Perlu Revisi', cls: 'bg-peach text-peach-deep', icon: null };
      case 'ditolak':
        return { label: 'Ditolak', cls: 'bg-peach text-peach-deep', icon: null };
      case 'diterbitkan':
        return { label: 'Nomor Terbit', cls: 'bg-lime-soft text-lime-deep', icon: null };
      default:
        return { label: status, cls: 'bg-surface-raised border border-border text-text', icon: null };
    }
  };

  const hasActiveFilter =
    statusFilter !== 'all' ||
    typeFilter !== 'all' ||
    dateFrom !== '' ||
    dateTo !== '' ||
    searchQuery.trim() !== '';

  const resetFilters = () => {
    setStatusFilter('all');
    setTypeFilter('all');
    setDateFrom('');
    setDateTo('');
    setSearchQuery('');
    setCurrentPage(1);
  };

  // Filter letters locally with debounced search
  const filteredLetters = letters.filter(letter => {
    if (statusFilter !== 'all' && letter.status !== statusFilter) return false;
    if (typeFilter !== 'all' && letter.letter_type_id !== typeFilter) return false;

    const targetDate = letter.issued_date || letter.creation_date;
    if (dateFrom && targetDate < dateFrom) return false;
    if (dateTo && targetDate > dateTo) return false;

    if (debouncedSearch.trim() !== '') {
      const q = debouncedSearch.toLowerCase();
      const matchSubj = letter.subject?.toLowerCase().includes(q);
      const matchRef = letter.reference_number?.toLowerCase().includes(q);
      const matchDraft = letter.draft_number?.toLowerCase().includes(q);
      const matchRec = letter.recipient_name?.toLowerCase().includes(q);
      if (!matchSubj && !matchRef && !matchDraft && !matchRec) return false;
    }
    return true;
  });

  const totalPages = Math.max(1, Math.ceil(filteredLetters.length / itemsPerPage));
  const paginatedLetters = filteredLetters.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const canModifyLetter = (l: OutgoingLetter) =>
    user?.role === 'admin' || l.creator_id === user?.id;

  return (
    <div className="p-4 sm:p-6 lg:p-7 max-w-[1600px] mx-auto space-y-6">
      {/* Top Header: Title & Action Button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-text tracking-tight">
            Surat Keluar
          </h1>
          <div className="flex flex-wrap items-center gap-2 mt-1">
            <p className="text-xs sm:text-sm text-muted">
              Susun naskah dinas, ajukan pemeriksaan berjenjang, dan terbitkan nomor surat resmi ({filteredLetters.length} surat).
            </p>
            <HelperTooltip
              term="Naskah Dinas"
              explanation="Konsep surat resmi sekolah. Alurnya: Draft dibuat pengaju, diperiksa Tata Usaha, disetujui Kepala Sekolah, lalu diberi nomor resmi."
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-surface border border-border hover:bg-btn-primary hover:text-btn-primary-text text-text text-xs font-semibold transition-colors cursor-pointer shrink-0 group"
            title="Ekspor Rekapitulasi Surat Keluar ke Excel"
          >
            <Download className="w-3.5 h-3.5 text-lime-deep group-hover:text-btn-primary-text transition-colors" />
            <span className="hidden sm:inline">Ekspor Excel</span>
          </button>
          <button
            type="button"
            onClick={handleExportPDF}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-surface border border-border hover:bg-btn-primary hover:text-btn-primary-text text-text text-xs font-semibold transition-colors cursor-pointer shrink-0"
            title="Ekspor Buku Agenda Surat Keluar ke PDF"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Ekspor PDF</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingLetterId(null);
              resetForm();
              setShowCreateModal(true);
              setCreateStep(1);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-btn-primary hover:bg-btn-primary-hover text-btn-primary-text text-xs font-semibold transition-colors cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Buat Surat Keluar</span>
          </button>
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
              aria-label="Cari surat keluar"
              placeholder="Cari no. surat resmi, draft, perihal, atau tujuan..."
              className="w-full pl-10 pr-4 py-2.5 text-xs text-text placeholder:text-muted rounded-full bg-surface-raised border border-border focus:bg-surface focus:outline-none focus:border-lilac-deep transition-colors"
            />
          </div>

          <div className="relative w-full sm:w-auto sm:min-w-[165px]">
            <select
              value={typeFilter}
              aria-label="Filter jenis surat keluar"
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

          <div className="relative w-full sm:w-auto sm:min-w-[190px]">
            <select
              value={statusFilter}
              aria-label="Filter status surat keluar"
              onChange={e => {
                setStatusFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full appearance-none pl-4 pr-9 py-2.5 text-xs rounded-full bg-surface-raised border border-border text-text font-semibold focus:bg-surface focus:outline-none focus:border-lilac-deep transition-colors cursor-pointer"
            >
              <option value="all">Semua Status</option>
              <option value="draft">Draft</option>
              <option value="diajukan">Diajukan (Periksa TU)</option>
              <option value="diperiksa_tu">Sedang Diperiksa TU</option>
              <option value="menunggu_persetujuan">Menunggu Persetujuan Kepsek</option>
              <option value="disetujui">Disetujui Kepsek</option>
              <option value="perlu_revisi">Perlu Revisi</option>
              <option value="diterbitkan">Nomor Terbit</option>
              <option value="ditolak">Ditolak</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-muted absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 pt-2.5 border-t border-border text-xs">
          <span className="text-muted font-semibold w-full sm:w-auto">Rentang Tanggal Naskah:</span>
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
          title={hasActiveFilter ? 'Tidak ada surat keluar yang cocok' : 'Belum ada pengajuan surat keluar'}
          description={
            hasActiveFilter
              ? 'Ubah kata kunci pencarian, status, atau rentang tanggal untuk menemukan surat keluar.'
              : 'Buat konsep naskah dinas pertama menggunakan template resmi sekolah atau tulis dari awal.'
          }
          actionLabel={hasActiveFilter ? 'Reset Filter' : 'Buat Surat Pertama'}
          onAction={
            hasActiveFilter
              ? resetFilters
              : () => {
                  setEditingLetterId(null);
                  resetForm();
                  setShowCreateModal(true);
                  setCreateStep(1);
                }
          }
        />
      ) : (
        <div className="bg-surface border border-border rounded-[1.5rem] overflow-hidden">
          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-surface-raised text-muted font-bold border-b border-border text-xs uppercase tracking-wider">
                  <th className="py-3.5 px-4 font-bold">No. Surat Resmi / Draft</th>
                  <th className="py-3.5 px-4 font-bold">Jenis Surat</th>
                  <th className="py-3.5 px-4 font-bold">Perihal</th>
                  <th className="py-3.5 px-4 font-bold">Tujuan / Penerima</th>
                  <th className="py-3.5 px-4 font-bold">Tanggal</th>
                  <th className="py-3.5 px-4 font-bold">Status</th>
                  <th className="py-3.5 px-4 font-bold text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {paginatedLetters.map(l => {
                  const badge = getStatusBadge(l.status);
                  const BadgeIcon = badge.icon;
                  const typeObj = letterTypes.find(t => t.id === l.letter_type_id);
                  const editable = canModifyLetter(l);

                  return (
                    <tr key={l.id} className="hover:bg-surface-raised transition-colors">
                      <td className="py-3.5 px-4 font-mono font-bold text-text tabular-nums">
                        {l.reference_number ? (
                          <span className="text-lilac-deep font-bold">{l.reference_number}</span>
                        ) : (
                          <span className="text-muted">{l.draft_number}</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 font-medium text-muted">
                        {typeObj?.name || 'Surat Dinas'}
                      </td>
                      <td className="py-3.5 px-4 max-w-xs">
                        <button
                          type="button"
                          onClick={() => setSelectedDetailLetter(l)}
                          className="font-semibold text-text hover:text-lilac-deep text-left truncate block w-full cursor-pointer transition-colors"
                          title={l.subject}
                        >
                          {l.subject}
                        </button>
                        {l.file_name && (
                          <div className="flex items-center gap-1 text-xs text-muted mt-0.5">
                            <Paperclip className="w-3.5 h-3.5 text-muted shrink-0" />
                            <span className="truncate">{l.file_name}</span>
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-muted max-w-xs truncate">
                        {l.recipient_name}
                      </td>
                      <td className="py-3.5 px-4 text-muted tabular-nums whitespace-nowrap">
                        {formatDateIndo(l.issued_date || l.creation_date)}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold ${badge.cls}`}
                        >
                          {BadgeIcon && <BadgeIcon className="w-3.5 h-3.5" />}
                          <span>{badge.label}</span>
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedDetailLetter(l)}
                            className="px-3 py-1.5 rounded-full bg-surface-raised border border-border hover:bg-btn-primary hover:text-btn-primary-text text-text font-semibold text-xs flex items-center gap-1 cursor-pointer transition-colors"
                            title="Detail & Alur Naskah"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            <span>Detail</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setPreviewLetter(l)}
                            aria-label={`Pratinjau kop surat ${l.draft_number}`}
                            className="p-2 rounded-full bg-sky hover:bg-btn-primary hover:text-btn-primary-text text-sky-deep cursor-pointer transition-colors"
                            title="Pratinjau Kop Surat Resmi"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDownloadLetterPDF(l)}
                            aria-label={`Unduh PDF surat ${l.reference_number || l.draft_number}`}
                            className="p-2 rounded-full bg-lime-soft hover:bg-lime text-lime-deep hover:text-ink-fixed cursor-pointer transition-colors"
                            title="Unduh Berkas PDF Resmi"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>

                          {editable && (l.status === 'draft' || l.status === 'perlu_revisi') && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleStartEdit(l)}
                                aria-label={`Edit draf ${l.draft_number}`}
                                className="p-2 rounded-full bg-surface-raised border border-border hover:bg-btn-primary hover:text-btn-primary-text text-text cursor-pointer transition-colors"
                                title="Edit Draf Surat"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={submitting}
                                onClick={() => handleSubmitForReview(l.id, l.draft_number)}
                                className="px-3 py-1.5 rounded-full bg-btn-primary hover:bg-btn-primary-hover text-btn-primary-text font-semibold text-xs flex items-center gap-1 cursor-pointer disabled:opacity-50 transition-colors"
                                title="Ajukan Persetujuan"
                              >
                                <Send className="w-3 h-3" />
                                <span>Ajukan</span>
                              </button>
                            </>
                          )}

                          {l.status === 'disetujui' && user?.role === 'admin' && (
                            <button
                              type="button"
                              onClick={() =>
                                setIssueTarget({
                                  id: l.id,
                                  subject: l.subject,
                                  draftNum: l.draft_number
                                })
                              }
                              className="px-3 py-1.5 rounded-full bg-lime hover:opacity-90 text-ink-fixed font-bold text-xs flex items-center gap-1 cursor-pointer transition-colors"
                              title="Terbitkan Nomor Surat Resmi"
                            >
                              <FileCheck className="w-3.5 h-3.5" />
                              <span>Beri Nomor</span>
                            </button>
                          )}

                          {editable && (l.status === 'draft' || l.status === 'ditolak') && (
                            <button
                              type="button"
                              onClick={() =>
                                setDeleteTarget({ id: l.id, num: l.reference_number || l.draft_number })
                              }
                              aria-label={`Hapus surat ${l.reference_number || l.draft_number}`}
                              className="p-2 rounded-full bg-peach hover:bg-[#b4531f] text-peach-deep hover:text-white cursor-pointer transition-colors"
                              title="Hapus Draf"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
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
            {paginatedLetters.map(l => {
              const badge = getStatusBadge(l.status);
              const editable = canModifyLetter(l);
              return (
                <div key={l.id} className="p-4 space-y-3 hover:bg-surface-raised transition-colors">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-xs text-text bg-surface-raised border border-border px-2.5 py-1 rounded-full">
                      {l.reference_number || l.draft_number}
                    </span>
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${badge.cls}`}>
                      {badge.label}
                    </span>
                  </div>

                  <div>
                    <div className="text-sm font-bold text-text leading-snug">{l.subject}</div>
                    <div className="text-xs text-muted mt-1">
                      Tujuan: {l.recipient_name} · {formatDateIndo(l.issued_date || l.creation_date)}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-border">
                    <button
                      type="button"
                      onClick={() => setPreviewLetter(l)}
                      className="px-3 py-1.5 rounded-full bg-sky hover:bg-btn-primary hover:text-btn-primary-text text-sky-deep text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Kop</span>
                    </button>

                    {l.status === 'disetujui' && user?.role === 'admin' && (
                      <button
                        type="button"
                        onClick={() =>
                          setIssueTarget({ id: l.id, subject: l.subject, draftNum: l.draft_number })
                        }
                        className="px-3 py-1.5 rounded-full bg-lime hover:opacity-90 text-ink-fixed text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        <FileCheck className="w-3.5 h-3.5" />
                        <span>Beri Nomor</span>
                      </button>
                    )}

                    {editable && (l.status === 'draft' || l.status === 'perlu_revisi') && (
                      <button
                        type="button"
                        onClick={() => handleStartEdit(l)}
                        className="px-3 py-1.5 rounded-full bg-surface-raised border border-border hover:bg-panel text-text text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setSelectedDetailLetter(l)}
                      className="px-3.5 py-1.5 rounded-full bg-btn-primary hover:bg-btn-primary-hover text-btn-primary-text text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <FileText className="w-3.5 h-3.5" />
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
              dari <span className="font-bold text-text">{filteredLetters.length} surat</span>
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

      {/* Modal Multi-Step: Buat / Edit Surat Keluar */}
      {showCreateModal && (
        <div
          className="fixed inset-0 z-50 bg-backdrop backdrop-blur-[2px] flex items-start sm:items-center justify-center p-3 sm:p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Penyusunan Surat Keluar Resmi"
        >
          <div className="bg-surface border border-border rounded-[1.5rem] max-w-2xl w-full overflow-hidden my-auto max-h-[92dvh] flex flex-col">
            <div className="min-h-16 py-3 px-4 sm:px-6 bg-surface-raised border-b border-border flex items-start sm:items-center justify-between gap-2 shrink-0">
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-text truncate">
                  {editingLetterId ? 'Edit Naskah Surat Keluar' : 'Penyusunan Surat Keluar Resmi'}
                </h3>
                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mt-1.5">
                  <span
                    className={`w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                      createStep >= 1 ? 'bg-lime text-ink-fixed' : 'bg-surface border border-border text-muted'
                    }`}
                  >
                    1
                  </span>
                  <span className="text-xs font-semibold text-text">Info Dasar</span>
                  <span className="text-muted">→</span>
                  <span
                    className={`w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                      createStep >= 2 ? 'bg-lime text-ink-fixed' : 'bg-surface border border-border text-muted'
                    }`}
                  >
                    2
                  </span>
                  <span className="text-xs font-semibold text-text">Naskah</span>
                  <span className="text-muted">→</span>
                  <span
                    className={`w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                      createStep === 3 ? 'bg-lime text-ink-fixed' : 'bg-surface border border-border text-muted'
                    }`}
                  >
                    3
                  </span>
                  <span className="text-xs font-semibold text-text">Ajukan</span>
                </div>
              </div>

              <button
                type="button"
                aria-label="Tutup form surat keluar"
                onClick={() => setShowCreateModal(false)}
                className="p-1.5 text-muted hover:text-text hover:bg-surface rounded-full cursor-pointer transition-colors shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-6 text-xs flex-1 overflow-y-auto">
              {createStep === 1 && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-text font-semibold mb-1.5">Jenis / Klasifikasi Surat *</label>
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

                  <div>
                    <label className="block text-text font-semibold mb-1.5">Perihal Surat *</label>
                    <input
                      type="text"
                      required
                      placeholder="Contoh: Undangan Rapat Pleno Komite Sekolah"
                      value={formData.subject}
                      onChange={e => setFormData({ ...formData, subject: e.target.value })}
                      className="w-full px-4 py-2.5 rounded-full bg-surface-raised border border-border text-text placeholder:text-muted/70 focus:bg-surface focus:outline-none focus:border-lilac-deep transition-colors"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-text font-semibold mb-1.5">Nama Penerima / Kepada Yth. *</label>
                      <input
                        type="text"
                        required
                        placeholder="Contoh: Kepala Dinas Pendidikan"
                        value={formData.recipient_name}
                        onChange={e => setFormData({ ...formData, recipient_name: e.target.value })}
                        className="w-full px-4 py-2.5 rounded-full bg-surface-raised border border-border text-text placeholder:text-muted/70 focus:bg-surface focus:outline-none focus:border-lilac-deep transition-colors"
                      />
                    </div>
                    <div>
                      <label className="block text-text font-semibold mb-1.5">Instansi / Lembaga Penerima</label>
                      <input
                        type="text"
                        placeholder="Contoh: Dinas Pendidikan Provinsi DKI Jakarta"
                        value={formData.recipient_organization}
                        onChange={e => setFormData({ ...formData, recipient_organization: e.target.value })}
                        className="w-full px-4 py-2.5 rounded-full bg-surface-raised border border-border text-text placeholder:text-muted/70 focus:bg-surface focus:outline-none focus:border-lilac-deep transition-colors"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-text font-semibold mb-1.5">Alamat / Tempat Penerima</label>
                    <input
                      type="text"
                      placeholder="Contoh: Jl. Gatot Subroto Kav. 40-41, Jakarta Selatan"
                      value={formData.recipient_address}
                      onChange={e => setFormData({ ...formData, recipient_address: e.target.value })}
                      className="w-full px-4 py-2.5 rounded-full bg-surface-raised border border-border text-text placeholder:text-muted/70 focus:bg-surface focus:outline-none focus:border-lilac-deep transition-colors"
                    />
                  </div>
                </div>
              )}

              {createStep === 2 && (
                <div className="space-y-4">
                  <div className="p-4 bg-lilac rounded-[1.25rem]">
                    <label className="text-xs font-bold text-text mb-2 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-lilac-deep" />
                      Gunakan Template Resmi Sekolah:
                    </label>
                    <div className="flex flex-wrap gap-2 mt-1.5">
                      {templates.map(tmpl => (
                        <button
                          key={tmpl.id}
                          type="button"
                          onClick={() => handleApplyTemplate(tmpl.id)}
                          className="px-3.5 py-1.5 rounded-full bg-surface hover:bg-btn-primary hover:text-btn-primary-text text-text border border-border text-xs font-semibold transition-colors cursor-pointer"
                        >
                          + {tmpl.name}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-text font-semibold mb-1.5">Isi Surat / Naskah Dinas *</label>
                    <textarea
                      rows={9}
                      required
                      placeholder="Tuliskan isi lengkap naskah dinas surat..."
                      value={formData.content}
                      onChange={e => setFormData({ ...formData, content: e.target.value })}
                      className="w-full px-4 py-3 rounded-[1rem] bg-surface-raised border border-border text-text placeholder:text-muted/70 focus:bg-surface focus:outline-none focus:border-lilac-deep font-sans leading-relaxed transition-colors"
                    />
                  </div>

                  <FileAttachmentField
                    label="Lampiran Dokumen Pendukung (Opsional)"
                    fileName={formData.file_name}
                    filePath={formData.file_path}
                    onUploaded={res =>
                      setFormData(prev => ({
                        ...prev,
                        file_path: res.file_path,
                        file_name: res.file_name
                      }))
                    }
                    onClear={() =>
                      setFormData(prev => ({
                        ...prev,
                        file_path: '',
                        file_name: ''
                      }))
                    }
                  />
                </div>
              )}

              {createStep === 3 && (
                <div className="space-y-4">
                  <div className="p-4 bg-surface-raised border border-border rounded-[1.25rem] space-y-2">
                    <div className="text-xs font-bold text-text border-b border-border pb-2">
                      Ringkasan Pengajuan Surat
                    </div>
                    <div className="flex justify-between gap-3">
                      <span className="text-muted">Perihal:</span>
                      <span className="font-semibold text-text text-right">{formData.subject}</span>
                    </div>
                    <div className="flex justify-between gap-3">
                      <span className="text-muted">Kepada:</span>
                      <span className="font-semibold text-text text-right">
                        {formData.recipient_name}{' '}
                        {formData.recipient_organization && `(${formData.recipient_organization})`}
                      </span>
                    </div>
                    <div className="flex justify-between gap-3">
                      <span className="text-muted">Penandatangan Resmi:</span>
                      <span className="text-text">{settings?.principal_name || 'Kepala Sekolah'}</span>
                    </div>
                    {formData.file_name && (
                      <div className="flex justify-between gap-3">
                        <span className="text-muted">Lampiran:</span>
                        <span className="text-lime-deep font-semibold">{formData.file_name}</span>
                      </div>
                    )}
                  </div>

                  <div className="p-3.5 bg-surface-raised border border-border rounded-[1.25rem]">
                    <WorkflowStepper status="draft" compact />
                  </div>

                  <div>
                    <span className="text-text block text-xs font-semibold mb-1.5">Pratinjau Isi Naskah:</span>
                    <div className="p-4 bg-surface-raised border border-border rounded-[1rem] text-text whitespace-pre-line text-xs max-h-40 overflow-y-auto leading-relaxed">
                      {formData.content || '(Isi naskah belum ditulis)'}
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="min-h-16 py-3 px-4 sm:px-6 bg-surface-raised border-t border-border flex flex-wrap items-center justify-between gap-2 shrink-0">
              {createStep > 1 ? (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setCreateStep(createStep - 1)}
                  className="px-4 py-2 rounded-full bg-surface border border-border hover:bg-panel text-text font-semibold cursor-pointer disabled:opacity-50 transition-colors text-xs"
                >
                  ← Kembali
                </button>
              ) : (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 rounded-full bg-surface border border-border hover:bg-panel text-text font-semibold cursor-pointer disabled:opacity-50 transition-colors text-xs"
                >
                  Batal
                </button>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2">
                {createStep < 3 ? (
                  <button
                    type="button"
                    onClick={() => {
                      if (createStep === 1 && (!formData.subject || !formData.recipient_name)) {
                        warning('Lengkapi perihal dan nama penerima terlebih dahulu!', 'Form Belum Lengkap');
                        return;
                      }
                      setCreateStep(createStep + 1);
                    }}
                    className="px-5 py-2 rounded-full bg-btn-primary hover:bg-btn-primary-hover text-btn-primary-text font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <span>Lanjutkan</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={handleSaveDraft}
                      className="px-4 py-2 rounded-full bg-surface border border-border hover:bg-panel text-text font-semibold cursor-pointer disabled:opacity-50 transition-colors"
                    >
                      Simpan Draft
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={handleSaveAndSubmit}
                      className="px-5 py-2 rounded-full bg-lime hover:opacity-90 text-ink-fixed font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60 transition-colors"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{submitting ? 'Mengajukan...' : 'Ajukan Persetujuan'}</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Preview Kop Surat Resmi */}
      {previewLetter && settings && (
        <LetterPreviewModal
          letter={previewLetter}
          settings={settings}
          onClose={() => setPreviewLetter(null)}
        />
      )}

      {/* Modal Detail & Riwayat Surat Keluar */}
      {selectedDetailLetter && (
        <div
          className="fixed inset-0 z-50 bg-backdrop backdrop-blur-[2px] flex items-start sm:items-center justify-center p-3 sm:p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Detail Surat Keluar"
        >
          <div className="bg-surface border border-border rounded-[1.5rem] max-w-2xl w-full p-4 sm:p-6 space-y-4 my-auto max-h-[92dvh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-bold text-sky-deep px-3 py-1 rounded-full bg-sky">
                  {selectedDetailLetter.reference_number || selectedDetailLetter.draft_number}
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                    getStatusBadge(selectedDetailLetter.status).cls
                  }`}
                >
                  {getStatusBadge(selectedDetailLetter.status).label}
                </span>
              </div>
              <button
                type="button"
                aria-label="Tutup detail surat keluar"
                onClick={() => setSelectedDetailLetter(null)}
                className="p-1.5 text-muted hover:text-text hover:bg-surface-raised rounded-full cursor-pointer transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3.5 bg-surface-raised border border-border rounded-[1.25rem]">
              <WorkflowStepper status={selectedDetailLetter.status} />
            </div>

            <div className="space-y-3 text-xs">
              <div className="bg-surface-raised border border-border p-4 rounded-[1.25rem] space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <span className="text-muted font-medium">Perihal Surat:</span>
                  <span className="font-bold text-text">{selectedDetailLetter.subject}</span>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <span className="text-muted font-medium">Tujuan / Penerima:</span>
                  <span className="font-semibold text-text">
                    {selectedDetailLetter.recipient_name}{' '}
                    {selectedDetailLetter.recipient_organization &&
                      `(${selectedDetailLetter.recipient_organization})`}
                  </span>
                </div>
                {selectedDetailLetter.recipient_address && (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                    <span className="text-muted font-medium">Alamat Tujuan:</span>
                    <span className="text-text">{selectedDetailLetter.recipient_address}</span>
                  </div>
                )}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <span className="text-muted font-medium">Tanggal Naskah:</span>
                  <span className="text-text font-mono">
                    {formatDateIndo(selectedDetailLetter.issued_date || selectedDetailLetter.creation_date)}
                  </span>
                </div>
                {selectedDetailLetter.reference_number && (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                    <span className="text-muted font-medium">Nomor Surat Resmi Sah:</span>
                    <span className="text-lilac-deep font-bold font-mono">
                      {selectedDetailLetter.reference_number}
                    </span>
                  </div>
                )}
              </div>

              {selectedDetailLetter.revision_notes && (
                <div className="p-3.5 bg-peach rounded-[1.25rem] text-peach-deep text-xs">
                  <div className="font-bold flex items-center gap-1.5 mb-1">
                    <RotateCcw className="w-4 h-4" />
                    Catatan Permintaan Revisi:
                  </div>
                  <p className="leading-relaxed text-text">{selectedDetailLetter.revision_notes}</p>
                </div>
              )}

              {selectedDetailLetter.rejection_notes && (
                <div className="p-3.5 bg-peach rounded-[1.25rem] text-peach-deep text-xs">
                  <div className="font-bold flex items-center gap-1.5 mb-1">
                    <Ban className="w-4 h-4" />
                    Alasan Penolakan:
                  </div>
                  <p className="leading-relaxed text-text">{selectedDetailLetter.rejection_notes}</p>
                </div>
              )}

              <div>
                <span className="font-bold text-text block mb-1.5">Isi Naskah Dinas:</span>
                <div className="p-4 bg-surface-raised border border-border rounded-[1rem] text-text whitespace-pre-line leading-relaxed max-h-48 overflow-y-auto text-justify">
                  {selectedDetailLetter.content}
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-border flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setPreviewLetter(selectedDetailLetter);
                    setSelectedDetailLetter(null);
                  }}
                  className="px-3.5 py-2 rounded-full bg-sky hover:bg-btn-primary hover:text-btn-primary-text text-sky-deep text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Kop Surat</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadLetterPDF(selectedDetailLetter)}
                  className="px-3.5 py-2 rounded-full bg-lime-soft hover:bg-lime text-lime-deep hover:text-ink-fixed text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Unduh PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadLetterWord(selectedDetailLetter)}
                  className="px-3.5 py-2 rounded-full bg-surface-raised border border-border hover:bg-panel text-text text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Unduh Word</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {canModifyLetter(selectedDetailLetter) &&
                  (selectedDetailLetter.status === 'draft' ||
                    selectedDetailLetter.status === 'perlu_revisi') && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleStartEdit(selectedDetailLetter)}
                        className="px-3.5 py-2 rounded-full bg-surface-raised border border-border hover:bg-panel text-text text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Edit Naskah</span>
                      </button>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => {
                          handleSubmitForReview(
                            selectedDetailLetter.id,
                            selectedDetailLetter.draft_number
                          );
                          setSelectedDetailLetter(null);
                        }}
                        className="px-4 py-2 rounded-full bg-btn-primary hover:bg-btn-primary-hover text-btn-primary-text text-xs font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-50 transition-colors"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>Ajukan Persetujuan</span>
                      </button>
                    </>
                  )}

                {selectedDetailLetter.status === 'disetujui' && user?.role === 'admin' && (
                  <button
                    type="button"
                    onClick={() =>
                      setIssueTarget({
                        id: selectedDetailLetter.id,
                        subject: selectedDetailLetter.subject,
                        draftNum: selectedDetailLetter.draft_number
                      })
                    }
                    className="px-4 py-2 rounded-full bg-lime hover:opacity-90 text-ink-fixed text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <FileCheck className="w-3.5 h-3.5" />
                    <span>Beri Nomor Resmi</span>
                  </button>
                )}

                {canModifyLetter(selectedDetailLetter) &&
                  (selectedDetailLetter.status === 'draft' ||
                    selectedDetailLetter.status === 'ditolak') && (
                    <button
                      type="button"
                      onClick={() => {
                        setDeleteTarget({
                          id: selectedDetailLetter.id,
                          num: selectedDetailLetter.reference_number || selectedDetailLetter.draft_number
                        });
                        setSelectedDetailLetter(null);
                      }}
                      className="px-3.5 py-2 rounded-full bg-peach hover:bg-[#b4531f] text-peach-deep hover:text-white text-xs font-semibold cursor-pointer transition-colors"
                    >
                      Hapus
                    </button>
                  )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Konfirmasi Penerbitan Nomor Surat Resmi (Irreversible) */}
      <ConfirmDialog
        isOpen={Boolean(issueTarget)}
        title="Terbitkan Nomor Surat Resmi?"
        description={`Nomor surat keluar resmi akan dialokasikan secara berurutan untuk draf ${issueTarget?.draftNum || ''} (${issueTarget?.subject || ''}).`}
        warningText="Perhatian: Nomor surat resmi yang sudah diterbitkan bersifat permanen, tercatat pada buku agenda surat keluar, dan tidak dapat dibatalkan atau digunakan ulang."
        confirmLabel="Ya, Terbitkan Nomor"
        variant="warning"
        loading={submitting}
        onConfirm={handleConfirmIssueNumber}
        onCancel={() => setIssueTarget(null)}
      />

      {/* Konfirmasi Hapus Surat Keluar */}
      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        title="Hapus Surat Keluar"
        description={`Apakah Anda yakin ingin menghapus surat keluar ${deleteTarget?.num || ''}?`}
        warningText="Dokumen yang dihapus akan hilang dari daftar pengajuan dan tidak dapat dipulihkan kembali."
        confirmLabel="Ya, Hapus Surat"
        variant="danger"
        loading={submitting}
        onConfirm={handleDeleteDraftConfirm}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
