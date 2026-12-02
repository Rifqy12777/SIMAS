import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import {
  IncomingLetter,
  OutgoingLetter,
  Disposition,
  ActivityLogItem,
  SchoolSettings
} from '../types';
import { formatDateIndo, formatDateTimeIndo } from '../utils/formatters';
import { StatCardSkeleton, TableSkeleton } from '../components/common/SkeletonLoaders';
import { EmptyState } from '../components/common/EmptyState';
import {
  Mail,
  Send,
  GitBranch,
  CheckSquare,
  AlertTriangle,
  Clock,
  ArrowRight,
  RefreshCw,
  FileText,
  AlertCircle,
  CheckCircle2,
  RotateCcw,
  FileSearch,
  ShieldCheck,
  Calendar as CalendarIcon,
  Plus,
  BarChart3
} from 'lucide-react';

interface DashboardPageProps {
  onNavigate: (tab: string) => void;
}

interface ActionItem {
  id: string;
  code: string;
  title: string;
  subtitle: string;
  pillLabel: string;
  pillTone: 'peach' | 'lilac';
  icon: React.ElementType;
  targetTab: string;
}

const MONTH_NAMES = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember'
];

const WEEKDAYS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

export const DashboardPage: React.FC<DashboardPageProps> = ({ onNavigate }) => {
  const { user } = useAuth();

  const [loading, setLoading] = useState(true);
  const [errorState, setErrorState] = useState<string | null>(null);

  const [summary, setSummary] = useState<any>(null);
  const [settings, setSettings] = useState<SchoolSettings | null>(null);
  const [incomingLetters, setIncomingLetters] = useState<IncomingLetter[]>([]);
  const [outgoingLetters, setOutgoingLetters] = useState<OutgoingLetter[]>([]);
  const [dispositions, setDispositions] = useState<Disposition[]>([]);
  const [activityLogs, setActivityLogs] = useState<ActivityLogItem[]>([]);
  const [recentTab, setRecentTab] = useState<'all' | 'masuk' | 'keluar'>('all');
  const [selectedDay, setSelectedDay] = useState<number | null>(null);

  const loadData = async () => {
    try {
      setLoading(true);
      setErrorState(null);

      const [sumData, settingsData, incData, outData, dispData, logs] = await Promise.all([
        api.getDashboardSummary().catch(() => null),
        api.getSchoolSettings().catch(() => null),
        api.getIncomingLetters().catch(() => []),
        api.getOutgoingLetters().catch(() => []),
        api.getDispositions().catch(() => []),
        api.getAuditLogs().catch(() => [])
      ]);

      setSummary(sumData);
      setSettings(settingsData);
      setIncomingLetters(incData);
      setOutgoingLetters(outData);
      setDispositions(dispData);
      setActivityLogs(logs.slice(0, 5));
    } catch (err: any) {
      setErrorState(err.message || 'Gagal memuat data dashboard persuratan.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [user?.id, user?.role]);

  const schoolShort = settings?.school_name
    ? settings.school_name
        .replace(/SEKOLAH MENENGAH KEJURUAN NEGERI/i, 'SMKN')
        .replace(/SEKOLAH MENENGAH ATAS NEGERI/i, 'SMAN')
    : 'Sekolah';

  const renderStatusPill = (status: string) => {
    switch (status) {
      case 'disetujui':
      case 'diterbitkan':
      case 'selesai':
        return (
          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-lime-soft text-lime-deep">
            {status === 'disetujui'
              ? 'Disetujui'
              : status === 'diterbitkan'
              ? 'Nomor terbit'
              : 'Selesai'}
          </span>
        );
      case 'diajukan':
      case 'diperiksa_tu':
        return (
          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-lilac text-lilac-deep">
            Pemeriksaan TU
          </span>
        );
      case 'menunggu_persetujuan':
        return (
          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-peach text-peach-deep">
            Perlu persetujuan
          </span>
        );
      case 'menunggu_disposisi':
        return (
          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-peach text-peach-deep">
            Perlu disposisi
          </span>
        );
      case 'didisposisikan':
      case 'sedang_ditindaklanjuti':
      case 'dalam_proses':
        return (
          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-lilac text-lilac-deep">
            Diproses
          </span>
        );
      case 'perlu_revisi':
      case 'ditolak':
        return (
          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-peach text-peach-deep">
            {status === 'perlu_revisi' ? 'Perlu revisi' : 'Ditolak'}
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-surface-raised border border-border text-text">
            {status === 'draft' ? 'Draf' : status === 'diarsipkan' ? 'Diarsipkan' : status.replace(/_/g, ' ')}
          </span>
        );
    }
  };

  // Current month calendar computation
  const today = useMemo(() => new Date(), []);
  const currentYear = today.getFullYear();
  const currentMonth = today.getMonth();
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  // Monday-first offset: Sun (0) -> 6, Mon (1) -> 0 ...
  const firstWeekdayOffset = (new Date(currentYear, currentMonth, 1).getDay() + 6) % 7;

  const deadlinesByDay = useMemo(() => {
    const map = new Map<number, Disposition[]>();
    dispositions.forEach(d => {
      if (d.status === 'selesai' || !d.deadline) return;
      const dt = new Date(d.deadline);
      if (dt.getFullYear() === currentYear && dt.getMonth() === currentMonth) {
        const day = dt.getDate();
        const existing = map.get(day) || [];
        existing.push(d);
        map.set(day, existing);
      }
    });
    return map;
  }, [dispositions, currentYear, currentMonth]);

  if (loading) {
    return (
      <div className="p-4 sm:p-6 max-w-[1600px] mx-auto grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_21rem] gap-5">
        <div className="space-y-5">
          <div className="h-16 bg-surface border border-border rounded-[1.5rem] animate-pulse" />
          <StatCardSkeleton count={4} />
          <TableSkeleton rows={4} cols={4} />
        </div>
        <div className="space-y-5">
          <div className="h-40 bg-surface border border-border rounded-[1.5rem] animate-pulse" />
          <div className="h-64 bg-surface border border-border rounded-[1.5rem] animate-pulse" />
        </div>
      </div>
    );
  }

  if (errorState) {
    return (
      <div className="p-8 max-w-xl mx-auto my-12 bg-surface border border-border rounded-[1.5rem] text-center">
        <div className="w-12 h-12 rounded-full bg-peach text-peach-deep flex items-center justify-center mx-auto mb-4">
          <AlertCircle className="w-6 h-6" />
        </div>
        <h3 className="text-base font-bold text-text">Gagal Memuat Dashboard</h3>
        <p className="text-sm text-muted mt-2 leading-relaxed">{errorState}</p>
        <button
          type="button"
          onClick={loadData}
          className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-btn-primary hover:bg-btn-primary-hover text-btn-primary-text text-xs font-semibold cursor-pointer transition-colors"
        >
          <RefreshCw className="w-4 h-4" />
          <span>Coba Lagi</span>
        </button>
      </div>
    );
  }

  // Derived metrics
  const totalIncoming = incomingLetters.length;
  const totalOutgoing = outgoingLetters.length;
  const pendingApprovalsAll = outgoingLetters.filter(
    l => l.status === 'menunggu_persetujuan' || l.status === 'diajukan' || l.status === 'diperiksa_tu'
  ).length;
  const activeDispositionsAll = dispositions.filter(d => d.status !== 'selesai').length;

  const adminAwaitingReview = outgoingLetters.filter(
    l => l.status === 'diajukan' || l.status === 'diperiksa_tu'
  );
  const adminAwaitingApproval = outgoingLetters.filter(l => l.status === 'menunggu_persetujuan');
  const adminNeedsRevision = outgoingLetters.filter(l => l.status === 'perlu_revisi');
  const adminUrgentDispositions = dispositions.filter(d => {
    if (d.status === 'selesai' || !d.deadline) return false;
    const diffDays = (new Date(d.deadline).getTime() - Date.now()) / (1000 * 3600 * 24);
    return diffDays <= 3;
  });

  const principalPendingDecision = outgoingLetters.filter(
    l => l.status === 'menunggu_persetujuan' || l.status === 'diajukan'
  );
  const principalNeedDisposition = incomingLetters.filter(i => i.status === 'menunggu_disposisi');
  const principalOverdueDispositions = dispositions.filter(d => {
    if (d.status === 'selesai' || !d.deadline) return false;
    return new Date(d.deadline) < new Date();
  });

  const staffMyDrafts = outgoingLetters.filter(
    l => l.creator_id === user?.id || (user?.username && l.creator_id === user?.username)
  );
  const staffNeedRevision = staffMyDrafts.filter(l => l.status === 'perlu_revisi');
  const staffPendingApproval = staffMyDrafts.filter(
    l => l.status === 'diajukan' || l.status === 'diperiksa_tu' || l.status === 'menunggu_persetujuan'
  );
  const staffMyIncompleteDispositions = dispositions.filter(d => d.status !== 'selesai');

  const monthlyStats = summary?.monthly_stats || [];
  const maxChartVal = Math.max(
    ...monthlyStats.map((m: any) => Math.max(m.incoming, m.outgoing)),
    10
  );

  // Build max 5 action items per role
  const actionItems: ActionItem[] = [];
  if (user?.role === 'admin') {
    adminNeedsRevision.forEach(l =>
      actionItems.push({
        id: `rev-${l.id}`,
        code: l.draft_number,
        title: l.subject,
        subtitle: l.revision_notes || l.rejection_notes || 'Perbaiki redaksi atau lampiran surat.',
        pillLabel: 'Perlu revisi',
        pillTone: 'peach',
        icon: RotateCcw,
        targetTab: 'surat-keluar'
      })
    );
    adminAwaitingReview.forEach(l =>
      actionItems.push({
        id: `revtu-${l.id}`,
        code: l.draft_number,
        title: l.subject,
        subtitle: `Tujuan: ${l.recipient_name} · Periksa tata naskah`,
        pillLabel: 'Periksa TU',
        pillTone: 'lilac',
        icon: FileSearch,
        targetTab: 'surat-keluar'
      })
    );
    adminAwaitingApproval.forEach(l =>
      actionItems.push({
        id: `app-${l.id}`,
        code: l.draft_number,
        title: l.subject,
        subtitle: `Tujuan: ${l.recipient_name} · Menunggu persetujuan Kepsek`,
        pillLabel: 'Menunggu kepsek',
        pillTone: 'peach',
        icon: ShieldCheck,
        targetTab: 'persetujuan'
      })
    );
    adminUrgentDispositions.forEach(d =>
      actionItems.push({
        id: `disp-${d.id}`,
        code: d.incoming_letter?.agenda_number || 'Disposisi',
        title: d.instruction,
        subtitle: `Tenggat: ${d.deadline ? formatDateIndo(d.deadline) : 'Segera'}`,
        pillLabel: 'Tenggat dekat',
        pillTone: 'peach',
        icon: AlertTriangle,
        targetTab: 'disposisi'
      })
    );
  } else if (user?.role === 'principal') {
    principalPendingDecision.forEach(l =>
      actionItems.push({
        id: `p-dec-${l.id}`,
        code: l.draft_number,
        title: l.subject,
        subtitle: `Tujuan: ${l.recipient_name} · Pengaju: ${l.creator?.full_name || 'Staf Sekolah'}`,
        pillLabel: 'Perlu keputusan',
        pillTone: 'peach',
        icon: ShieldCheck,
        targetTab: 'persetujuan'
      })
    );
    principalNeedDisposition.forEach(i =>
      actionItems.push({
        id: `p-disp-${i.id}`,
        code: i.agenda_number,
        title: i.subject,
        subtitle: `Dari: ${i.sender_name} · Tentukan penerima dan tenggat`,
        pillLabel: 'Perlu disposisi',
        pillTone: 'lilac',
        icon: Mail,
        targetTab: 'disposisi'
      })
    );
    principalOverdueDispositions.forEach(d =>
      actionItems.push({
        id: `p-over-${d.id}`,
        code: d.incoming_letter?.agenda_number || 'Disposisi',
        title: d.instruction,
        subtitle: `Tenggat terlewati: ${d.deadline ? formatDateIndo(d.deadline) : '-'}`,
        pillLabel: 'Terlambat',
        pillTone: 'peach',
        icon: AlertTriangle,
        targetTab: 'disposisi'
      })
    );
  } else {
    staffNeedRevision.forEach(l =>
      actionItems.push({
        id: `s-rev-${l.id}`,
        code: l.draft_number,
        title: l.subject,
        subtitle: l.revision_notes || l.rejection_notes || 'Perbaiki draf lalu ajukan ulang.',
        pillLabel: 'Perlu revisi',
        pillTone: 'peach',
        icon: RotateCcw,
        targetTab: 'surat-keluar'
      })
    );
    staffMyIncompleteDispositions.forEach(d =>
      actionItems.push({
        id: `s-disp-${d.id}`,
        code: d.incoming_letter?.agenda_number || 'Disposisi',
        title: d.instruction,
        subtitle: `Tenggat: ${d.deadline ? formatDateIndo(d.deadline) : 'Segera'}`,
        pillLabel: 'Tugas aktif',
        pillTone: 'lilac',
        icon: GitBranch,
        targetTab: 'disposisi'
      })
    );
    staffPendingApproval.forEach(l =>
      actionItems.push({
        id: `s-pend-${l.id}`,
        code: l.draft_number,
        title: l.subject,
        subtitle: `Tujuan: ${l.recipient_name}`,
        pillLabel: 'Diproses',
        pillTone: 'lilac',
        icon: Clock,
        targetTab: 'surat-keluar'
      })
    );
  }
  const visibleActions = actionItems.slice(0, 5);

  const statCards =
    user?.role === 'admin'
      ? [
          {
            label: 'Surat masuk',
            value: totalIncoming,
            caption: 'Teregistrasi buku agenda',
            icon: Mail,
            chipClass: 'bg-sky text-sky-deep'
          },
          {
            label: 'Surat keluar',
            value: totalOutgoing,
            caption: `Naskah ${schoolShort}`,
            icon: Send,
            chipClass: 'bg-lime-soft text-lime-deep'
          },
          {
            label: 'Menunggu persetujuan',
            value: pendingApprovalsAll,
            caption: 'Pemeriksaan TU & Kepsek',
            icon: Clock,
            chipClass: 'bg-peach text-peach-deep'
          },
          {
            label: 'Disposisi berjalan',
            value: activeDispositionsAll,
            caption: 'Tugas dalam pelaksanaan',
            icon: GitBranch,
            chipClass: 'bg-lilac text-lilac-deep'
          }
        ]
      : user?.role === 'principal'
      ? [
          {
            label: 'Menunggu keputusan',
            value: principalPendingDecision.length,
            caption: 'Butuh persetujuan Anda',
            icon: CheckSquare,
            chipClass: 'bg-peach text-peach-deep'
          },
          {
            label: 'Perlu disposisi',
            value: principalNeedDisposition.length,
            caption: 'Surat masuk baru',
            icon: Mail,
            chipClass: 'bg-sky text-sky-deep'
          },
          {
            label: 'Disposisi terlambat',
            value: principalOverdueDispositions.length,
            caption: 'Melewati batas tenggat',
            icon: AlertTriangle,
            chipClass: 'bg-peach text-peach-deep'
          },
          {
            label: 'Disposisi berjalan',
            value: activeDispositionsAll,
            caption: 'Tindak lanjut staf aktif',
            icon: GitBranch,
            chipClass: 'bg-lilac text-lilac-deep'
          }
        ]
      : [
          {
            label: 'Draf saya',
            value: staffMyDrafts.length,
            caption: 'Surat yang Anda ajukan',
            icon: Send,
            chipClass: 'bg-sky text-sky-deep'
          },
          {
            label: 'Perlu revisi',
            value: staffNeedRevision.length,
            caption: 'Dikembalikan untuk perbaikan',
            icon: RotateCcw,
            chipClass: 'bg-peach text-peach-deep'
          },
          {
            label: 'Menunggu keputusan',
            value: staffPendingApproval.length,
            caption: 'Sedang diperiksa TU/Kepsek',
            icon: Clock,
            chipClass: 'bg-lilac text-lilac-deep'
          },
          {
            label: 'Tugas disposisi',
            value: staffMyIncompleteDispositions.length,
            caption: 'Instruksi perlu selesai',
            icon: GitBranch,
            chipClass: 'bg-lime-soft text-lime-deep'
          }
        ];

  const ctaConfig =
    user?.role === 'admin'
      ? {
          badge: 'Aksi cepat TU',
          title: 'Catat surat masuk baru',
          desc: 'Registrasikan surat yang diterima sekolah ke buku agenda dan teruskan untuk disposisi.',
          buttonLabel: 'Catat surat masuk',
          targetTab: 'surat-masuk'
        }
      : user?.role === 'principal'
      ? {
          badge: 'Keputusan pimpinan',
          title: 'Tinjau pengajuan surat',
          desc: `${principalPendingDecision.length} naskah menunggu keputusan persetujuan dan tanda tangan Anda.`,
          buttonLabel: 'Buka persetujuan',
          targetTab: 'persetujuan'
        }
      : {
          badge: 'Pengajuan naskah',
          title: 'Buat pengajuan surat keluar',
          desc: 'Susun draf surat dinas dengan template sekolah dan ajukan pemeriksaan ke Tata Usaha.',
          buttonLabel: 'Ajukan surat keluar',
          targetTab: 'surat-keluar'
        };

  const recentInc =
    recentTab === 'keluar' ? [] : incomingLetters.slice(0, recentTab === 'masuk' ? 6 : 3);
  const recentOut =
    recentTab === 'masuk' ? [] : outgoingLetters.slice(0, recentTab === 'keluar' ? 6 : 3);
  const hasRecentRows = recentInc.length > 0 || recentOut.length > 0;

  const activeDispositionsList = dispositions.filter(d => d.status !== 'selesai').slice(0, 4);
  const selectedDayDispositions = selectedDay ? deadlinesByDay.get(selectedDay) || [] : [];

  return (
    <div className="p-4 sm:p-6 max-w-[1600px] mx-auto grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_21rem] gap-5 items-start">
      {/* LEFT MAIN COLUMN */}
      <div className="min-w-0 space-y-5">
        {/* Brief Greeting */}
        <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-1">
          <div className="min-w-0">
            <h1 className="text-lg sm:text-2xl font-bold text-text sm:truncate leading-snug">
              Selamat datang, {user?.full_name || 'Pengguna SIMAS'}
            </h1>
            <p className="text-xs sm:text-sm text-muted mt-0.5 sm:truncate leading-relaxed">
              {user?.role === 'admin' &&
                `Ringkasan tata persuratan ${schoolShort} hari ini.`}
              {user?.role === 'principal' &&
                `Ringkasan persetujuan dan disposisi ${schoolShort} hari ini.`}
              {user?.role === 'staff' &&
                `Pantau draf pengajuan dan tugas disposisi Anda di ${schoolShort}.`}
            </p>
          </div>
          <button
            type="button"
            onClick={loadData}
            aria-label="Muat ulang ringkasan dashboard"
            className="self-start sm:self-auto inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-surface border border-border hover:bg-surface-raised text-text text-xs font-semibold cursor-pointer transition-colors shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Segarkan</span>
          </button>
        </section>

        {/* 4 Role-Specific Stat Cards */}
        <section
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
          aria-label="Ringkasan statistik persuratan"
        >
          {statCards.map((card, idx) => {
            const Icon = card.icon;
            return (
              <div key={idx} className="bg-surface border border-border p-5 rounded-[1.5rem]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-muted">{card.label}</span>
                  <div
                    className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${card.chipClass}`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                </div>
                <div className="mt-3 text-3xl font-bold text-text tabular-nums">
                  {card.value}
                </div>
                <p className="text-xs text-muted mt-1">{card.caption}</p>
              </div>
            );
          })}
        </section>

        {/* Monthly Volume Bar Chart (Masuk = chart-in, Keluar = lime) with Dashed Grid */}
        <section className="bg-surface border border-border rounded-[1.5rem] p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-text">Volume surat bulanan</h2>
              <p className="text-xs text-muted mt-0.5">
                Perbandingan jumlah surat masuk dan surat keluar periode berjalan
              </p>
            </div>

            <div className="flex items-center gap-4 text-xs font-semibold">
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-chart-in inline-block border border-border" />
                <span className="text-text">Masuk</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-lime inline-block" />
                <span className="text-text">Keluar</span>
              </div>
            </div>
          </div>

          {monthlyStats.length === 0 ? (
            <EmptyState
              icon={BarChart3}
              title="Belum ada data grafik bulanan"
              description="Data volume surat bulanan akan tampil otomatis setelah surat masuk atau keluar dicatat."
              actionLabel="Catat surat pertama"
              onAction={() => onNavigate(user?.role === 'staff' ? 'surat-keluar' : 'surat-masuk')}
            />
          ) : (
            <div className="pt-5 pb-1">
              <div className="relative">
                {/* Dashed Horizontal Grid Lines */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 bottom-7 flex flex-col justify-between"
                >
                  <div className="border-t border-dashed border-border w-full" />
                  <div className="border-t border-dashed border-border w-full" />
                  <div className="border-t border-dashed border-border w-full" />
                  <div className="border-t border-dashed border-border w-full" />
                </div>

                <div className="relative z-10 grid grid-cols-6 gap-2 sm:gap-5 items-end h-44 sm:h-48">
                  {monthlyStats.map((item: any, idx: number) => {
                    const inHeight = Math.max(14, Math.round((item.incoming / maxChartVal) * 100));
                    const outHeight = Math.max(14, Math.round((item.outgoing / maxChartVal) * 100));

                    return (
                      <div key={idx} className="flex flex-col items-center h-full justify-end">
                        <div className="w-full flex items-end justify-center gap-1.5 sm:gap-2.5 h-full pb-2">
                          <div
                            tabIndex={0}
                            style={{ height: `${inHeight}%` }}
                            className="w-4 sm:w-6 bg-chart-in rounded-t-full relative flex justify-center group focus:outline-none cursor-default"
                            aria-label={`Surat masuk ${item.month}: ${item.incoming}`}
                          >
                            <span className="opacity-0 group-hover:opacity-100 group-focus:opacity-100 pointer-events-none absolute -top-7 text-xs font-bold text-[#f2f2ec] bg-sidebar border border-sidebar-border px-2 py-0.5 rounded-full tabular-nums transition-opacity z-20 shadow-sm">
                              {item.incoming}
                            </span>
                          </div>
                          <div
                            tabIndex={0}
                            style={{ height: `${outHeight}%` }}
                            className="w-4 sm:w-6 bg-lime rounded-t-full relative flex justify-center group focus:outline-none cursor-default"
                            aria-label={`Surat keluar ${item.month}: ${item.outgoing}`}
                          >
                            <span className="opacity-0 group-hover:opacity-100 group-focus:opacity-100 pointer-events-none absolute -top-7 text-xs font-bold text-ink-fixed bg-lime px-2 py-0.5 rounded-full tabular-nums transition-opacity z-20 shadow-sm">
                              {item.outgoing}
                            </span>
                          </div>
                        </div>
                        <span className="text-xs font-semibold text-muted mt-2 block w-full text-center">
                          {item.month}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Action Required List ("Perlu tindakan", max 5) */}
        <section className="bg-surface border border-border rounded-[1.5rem] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-text">Perlu tindakan</h2>
              <p className="text-xs text-muted mt-0.5">
                Daftar prioritas yang dapat langsung ditindaklanjuti
              </p>
            </div>
            {visibleActions.length > 0 && (
              <span className="px-3 py-1 rounded-full bg-peach text-peach-deep text-xs font-bold tabular-nums">
                {visibleActions.length} tugas
              </span>
            )}
          </div>

          {visibleActions.length === 0 ? (
            <div className="rounded-[1.5rem] bg-surface-raised border border-border p-6 text-center">
              <div className="w-11 h-11 rounded-full bg-lime-soft text-lime-deep flex items-center justify-center mx-auto mb-3">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <p className="text-sm font-bold text-text">Semua pekerjaan selesai</p>
              <p className="text-xs text-muted mt-1 max-w-md mx-auto">
                Tidak ada surat atau disposisi tertunda. Anda dapat membuka arsip digital untuk meninjau dokumen tersimpan.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('arsip')}
                className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-btn-primary text-btn-primary-text text-xs font-semibold cursor-pointer hover:bg-btn-primary-hover transition-colors"
              >
                <span>Buka arsip digital</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              {visibleActions.map(item => {
                const Icon = item.icon;
                return (
                  <button
                    type="button"
                    key={item.id}
                    onClick={() => onNavigate(item.targetTab)}
                    className="w-full p-3.5 rounded-[1.25rem] bg-surface-raised border border-border hover:bg-lime-soft text-left flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors cursor-pointer group"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                          item.pillTone === 'peach'
                            ? 'bg-peach text-peach-deep'
                            : 'bg-lilac text-lilac-deep'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-bold text-text font-mono">{item.code}</span>
                          <span
                            className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${
                              item.pillTone === 'peach'
                                ? 'bg-peach text-peach-deep'
                                : 'bg-lilac text-lilac-deep'
                            }`}
                          >
                            {item.pillLabel}
                          </span>
                        </div>
                        <p className="text-sm text-text font-semibold mt-1 truncate">{item.title}</p>
                        <p className="text-xs text-muted mt-0.5 truncate">{item.subtitle}</p>
                      </div>
                    </div>

                    <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-text group-hover:text-lilac-deep shrink-0 self-end sm:self-center">
                      <span>Tindak lanjuti</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Recent Letters ("Surat terbaru") with Pill Tabs */}
        <section className="bg-surface border border-border rounded-[1.5rem] p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-text">Surat terbaru</h2>
              <p className="text-xs text-muted mt-0.5">
                Ringkasan transaksi surat masuk dan surat keluar terkini
              </p>
            </div>

            <div className="flex items-center gap-1.5 bg-surface-raised border border-border p-1 rounded-full text-xs self-start sm:self-auto">
              {(['all', 'masuk', 'keluar'] as const).map(tab => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setRecentTab(tab)}
                  className={`px-3.5 py-1.5 rounded-full font-semibold transition-colors cursor-pointer ${
                    recentTab === tab
                      ? 'bg-btn-primary text-btn-primary-text'
                      : 'text-muted hover:text-text'
                  }`}
                >
                  {tab === 'all' ? 'Semua' : tab === 'masuk' ? 'Masuk' : 'Keluar'}
                </button>
              ))}
            </div>
          </div>

          {!hasRecentRows ? (
            <div className="rounded-[1.5rem] bg-surface-raised border border-border p-6 text-center">
              <div className="w-11 h-11 rounded-full bg-sky text-sky-deep flex items-center justify-center mx-auto mb-3">
                <FileText className="w-5 h-5" />
              </div>
              <p className="text-sm font-bold text-text">Belum ada surat pada kategori ini</p>
              <p className="text-xs text-muted mt-1">
                Mulai catat surat masuk atau ajukan surat keluar agar daftar terbaru terisi.
              </p>
              <button
                type="button"
                onClick={() => onNavigate(recentTab === 'keluar' ? 'surat-keluar' : 'surat-masuk')}
                className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-btn-primary text-btn-primary-text text-xs font-semibold cursor-pointer hover:bg-btn-primary-hover transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{recentTab === 'keluar' ? 'Buat surat keluar' : 'Catat surat masuk'}</span>
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs min-w-[600px]">
                <thead>
                  <tr className="text-xs font-bold text-muted border-b border-border">
                    <th className="py-3 px-3">Nomor berkas</th>
                    <th className="py-3 px-3">Perihal</th>
                    <th className="py-3 px-3">Pihak terkait</th>
                    <th className="py-3 px-3">Tanggal</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {recentInc.map(l => (
                    <tr key={`inc-${l.id}`} className="hover:bg-surface-raised transition-colors">
                      <td className="py-3 px-3 font-mono font-bold text-text whitespace-nowrap">
                        {l.agenda_number}
                      </td>
                      <td className="py-3 px-3 font-semibold text-text max-w-[200px] truncate" title={l.subject}>
                        {l.subject}
                      </td>
                      <td className="py-3 px-3 text-muted max-w-[150px] truncate">
                        {l.sender_name}
                      </td>
                      <td className="py-3 px-3 text-muted tabular-nums whitespace-nowrap">
                        {formatDateIndo(l.received_date)}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">{renderStatusPill(l.status)}</td>
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onNavigate('surat-masuk')}
                          className="text-lilac-deep font-semibold hover:underline cursor-pointer"
                        >
                          Buka
                        </button>
                      </td>
                    </tr>
                  ))}

                  {recentOut.map(l => (
                    <tr key={`out-${l.id}`} className="hover:bg-surface-raised transition-colors">
                      <td className="py-3 px-3 font-mono font-bold text-text whitespace-nowrap">
                        {l.reference_number || l.draft_number}
                      </td>
                      <td className="py-3 px-3 font-semibold text-text max-w-[200px] truncate" title={l.subject}>
                        {l.subject}
                      </td>
                      <td className="py-3 px-3 text-muted max-w-[150px] truncate">
                        {l.recipient_name}
                      </td>
                      <td className="py-3 px-3 text-muted tabular-nums whitespace-nowrap">
                        {formatDateIndo(l.issued_date || l.creation_date)}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">{renderStatusPill(l.status)}</td>
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onNavigate('surat-keluar')}
                          className="text-lilac-deep font-semibold hover:underline cursor-pointer"
                        >
                          Buka
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="pt-2 flex items-center justify-between text-xs border-t border-border">
            <span className="text-muted">
              Menampilkan {recentInc.length + recentOut.length} transaksi terbaru
            </span>
            <button
              type="button"
              onClick={() => onNavigate(recentTab === 'keluar' ? 'surat-keluar' : 'surat-masuk')}
              className="font-semibold text-lilac-deep hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <span>Lihat semua surat</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </section>
      </div>

      {/* RIGHT RAIL (21rem) */}
      <aside className="space-y-5" aria-label="Panel cepat dan jadwal">
        {/* CTA Card with Lime Button */}
        <section className="bg-cta text-cta-text border border-border rounded-[1.5rem] p-5 space-y-4">
          <span className="inline-flex items-center px-3 py-1 rounded-full bg-sidebar-hover text-lime text-xs font-semibold">
            {ctaConfig.badge}
          </span>
          <div>
            <h2 className="text-lg font-bold text-cta-text leading-snug">{ctaConfig.title}</h2>
            <p className="text-xs text-[#a8a8bd] mt-1.5 leading-relaxed">{ctaConfig.desc}</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate(ctaConfig.targetTab)}
            className="w-full py-3 px-5 rounded-full bg-lime hover:opacity-90 text-ink-fixed font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <span>{ctaConfig.buttonLabel}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </section>

        {/* Current Month Calendar with Disposition Deadlines */}
        <section className="bg-surface border border-border rounded-[1.5rem] p-5 space-y-3.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-sky text-sky-deep flex items-center justify-center">
                <CalendarIcon className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-text">
                  {MONTH_NAMES[currentMonth]} {currentYear}
                </h2>
                <p className="text-xs text-muted">Tenggat disposisi bulan ini</p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-muted pt-1">
            {WEEKDAYS.map(day => (
              <div key={day} className="py-1">
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-xs">
            {Array.from({ length: firstWeekdayOffset }).map((_, i) => (
              <div key={`empty-${i}`} className="h-9" />
            ))}
            {Array.from({ length: daysInMonth }).map((_, idx) => {
              const day = idx + 1;
              const isToday = day === today.getDate();
              const dayDisps = deadlinesByDay.get(day) || [];
              const hasDeadlines = dayDisps.length > 0;
              const isSelected = selectedDay === day;

              return (
                <button
                  type="button"
                  key={day}
                  onClick={() => setSelectedDay(isSelected ? null : day)}
                  aria-label={`${day} ${MONTH_NAMES[currentMonth]} ${currentYear}${
                    hasDeadlines ? `, ${dayDisps.length} tenggat disposisi` : ''
                  }`}
                  className={`h-9 rounded-full flex flex-col items-center justify-center relative tabular-nums transition-colors cursor-pointer ${
                    isToday
                      ? 'bg-lime text-ink-fixed font-bold'
                      : isSelected
                      ? 'bg-lilac text-lilac-deep ring-1 ring-lilac-deep font-bold'
                      : hasDeadlines
                      ? 'bg-lilac text-text font-semibold hover:opacity-90'
                      : 'text-text hover:bg-surface-raised'
                  }`}
                >
                  <span>{day}</span>
                  {hasDeadlines && (
                    <span
                      aria-hidden="true"
                      className={`w-1.5 h-1.5 rounded-full absolute bottom-1 ${
                        isToday ? 'bg-ink-fixed' : 'bg-lilac-deep'
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </div>

          {selectedDay && (
            <div className="p-3 rounded-[1rem] bg-surface-raised border border-border text-xs space-y-1.5">
              <div className="font-bold text-text">
                {selectedDay} {MONTH_NAMES[currentMonth]} {currentYear}
              </div>
              {selectedDayDispositions.length === 0 ? (
                <p className="text-muted">Tidak ada tenggat disposisi pada tanggal ini.</p>
              ) : (
                <div className="space-y-1">
                  {selectedDayDispositions.slice(0, 2).map(d => (
                    <button
                      type="button"
                      key={d.id}
                      onClick={() => onNavigate('disposisi')}
                      className="w-full text-left font-medium text-lilac-deep hover:underline truncate block cursor-pointer"
                    >
                      · {d.instruction}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>

        {/* Active Dispositions Card */}
        <section className="bg-surface border border-border rounded-[1.5rem] p-5 space-y-3.5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-text">Disposisi berjalan</h2>
            <button
              type="button"
              onClick={() => onNavigate('disposisi')}
              className="text-xs font-semibold text-lilac-deep hover:underline cursor-pointer"
            >
              Semua
            </button>
          </div>

          {activeDispositionsList.length === 0 ? (
            <div className="p-4 rounded-[1rem] bg-surface-raised border border-border text-center">
              <p className="text-xs font-semibold text-text">Tidak ada disposisi aktif</p>
              <p className="text-xs text-muted mt-1">
                Semua instruksi disposisi telah ditindaklanjuti.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {activeDispositionsList.map(d => {
                const isOverdue = d.deadline ? new Date(d.deadline) < today : false;
                return (
                  <button
                    type="button"
                    key={d.id}
                    onClick={() => onNavigate('disposisi')}
                    className="w-full p-3 rounded-[1rem] bg-surface-raised border border-border hover:bg-lime-soft text-left transition-colors cursor-pointer block"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-mono font-bold text-text truncate">
                        {d.incoming_letter?.agenda_number || 'Disposisi'}
                      </span>
                      <span
                        className={`text-xs px-2.5 py-0.5 rounded-full font-semibold shrink-0 ${
                          isOverdue ? 'bg-peach text-peach-deep' : 'bg-lilac text-lilac-deep'
                        }`}
                      >
                        {isOverdue ? 'Terlambat' : 'Berjalan'}
                      </span>
                    </div>
                    <p className="text-xs font-semibold text-text mt-1.5 line-clamp-2">
                      {d.instruction}
                    </p>
                    <p className="text-xs text-muted mt-1 tabular-nums">
                      Tenggat: {d.deadline ? formatDateIndo(d.deadline) : 'Segera'}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Recent Activities Card */}
        <section className="bg-surface border border-border rounded-[1.5rem] p-5 space-y-3.5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-text">Aktivitas terbaru</h2>
            {(user?.role === 'admin' || user?.role === 'principal') && (
              <button
                type="button"
                onClick={() => onNavigate('audit-log')}
                className="text-xs font-semibold text-lilac-deep hover:underline cursor-pointer"
              >
                Audit log
              </button>
            )}
          </div>

          {activityLogs.length === 0 ? (
            <div className="p-4 rounded-[1rem] bg-surface-raised border border-border text-center">
              <p className="text-xs font-semibold text-text">Belum ada aktivitas</p>
              <p className="text-xs text-muted mt-1">
                Riwayat tindakan pengguna akan tampil di sini.
              </p>
            </div>
          ) : (
            <div className="space-y-3.5">
              {activityLogs.map((log, index) => (
                <div key={log.id || index} className="flex items-start gap-3 text-xs">
                  <div className="w-8 h-8 rounded-full bg-lilac text-lilac-deep flex items-center justify-center font-bold text-xs shrink-0">
                    {log.user_name?.charAt(0) || 'P'}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-text leading-snug">
                      <strong className="font-semibold">
                        {log.user_name || 'Petugas SIMAS'}
                      </strong>{' '}
                      <span className="text-muted">{log.description || log.action}</span>
                    </p>
                    <span className="text-xs text-muted block mt-1 font-mono tabular-nums">
                      {formatDateTimeIndo(log.timestamp)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </aside>
    </div>
  );
};
