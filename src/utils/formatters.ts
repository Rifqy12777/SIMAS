import { IncomingStatus, OutgoingStatus, Urgency } from '../types';

export function formatDateIndo(dateStr?: string | null): string {
  if (!dateStr) return '-';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    }).format(d);
  } catch {
    return dateStr;
  }
}

export function formatDateTimeIndo(dateStr?: string | null): string {
  if (!dateStr) return '-';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(d);
  } catch {
    return dateStr;
  }
}

export function getUrgencyConfig(urgency: Urgency) {
  switch (urgency) {
    case 'segera':
      return {
        label: 'Segera',
        bg: 'bg-peach text-peach-deep',
        dot: 'bg-peach-deep'
      };
    case 'penting':
      return {
        label: 'Penting',
        bg: 'bg-lilac text-lilac-deep',
        dot: 'bg-lilac-deep'
      };
    case 'biasa':
    default:
      return {
        label: 'Biasa',
        bg: 'bg-surface-raised border border-border text-muted',
        dot: 'bg-muted'
      };
  }
}

export function getIncomingStatusConfig(status: IncomingStatus) {
  switch (status) {
    case 'baru_diterima':
      return { label: 'Baru', color: 'bg-sky text-sky-deep' };
    case 'menunggu_disposisi':
      return { label: 'Menunggu', color: 'bg-peach text-peach-deep' };
    case 'didisposisikan':
    case 'sedang_ditindaklanjuti':
      return { label: 'Diproses', color: 'bg-lilac text-lilac-deep' };
    case 'selesai':
      return { label: 'Selesai', color: 'bg-lime-soft text-lime-deep' };
    case 'diarsipkan':
      return { label: 'Diarsipkan', color: 'bg-surface-raised border border-border text-muted' };
    default:
      return { label: status, color: 'bg-surface-raised border border-border text-muted' };
  }
}

export function getOutgoingStatusConfig(status: OutgoingStatus) {
  switch (status) {
    case 'draft':
      return { label: 'Draft', color: 'bg-surface-raised border border-border text-muted' };
    case 'diajukan':
    case 'diperiksa_tu':
      return { label: 'Periksa TU', color: 'bg-lilac text-lilac-deep' };
    case 'menunggu_persetujuan':
      return { label: 'Menunggu', color: 'bg-peach text-peach-deep' };
    case 'disetujui':
    case 'diterbitkan':
      return { label: 'Disetujui', color: 'bg-lime-soft text-lime-deep' };
    case 'perlu_revisi':
      return { label: 'Revisi', color: 'bg-peach text-peach-deep' };
    case 'ditolak':
      return { label: 'Ditolak', color: 'bg-peach text-peach-deep' };
    case 'diarsipkan':
      return { label: 'Diarsipkan', color: 'bg-surface-raised border border-border text-muted' };
    default:
      return { label: status, color: 'bg-surface-raised border border-border text-muted' };
  }
}
