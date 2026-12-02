import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatDateTimeIndo } from '../utils/formatters';
import { EmptyState } from '../components/common/EmptyState';
import {
  Bell,
  CheckCircle2,
  Clock,
  CheckCheck,
  GitBranch,
  CheckSquare,
  AlertCircle,
  ArrowRight
} from 'lucide-react';

interface NotificationsPageProps {
  onNavigate?: (tab: string) => void;
}

export const NotificationsPage: React.FC<NotificationsPageProps> = ({ onNavigate }) => {
  const { user, notifications, unreadCount, markAsRead, markAllAsRead } = useAuth();
  const { success } = useToast();
  const [filterTab, setFilterTab] = useState<'all' | 'unread' | 'approval' | 'disposition'>('all');

  const filteredNotifs = notifications.filter(n => {
    if (filterTab === 'unread') return !n.is_read;
    if (filterTab === 'approval') {
      return (
        n.type === 'approval_needed' ||
        n.type === 'approved' ||
        n.type === 'revision_requested' ||
        n.type === 'rejected'
      );
    }
    if (filterTab === 'disposition') {
      return n.type === 'disposition_new' || n.type === 'disposition_update' || n.type === 'disposition_done';
    }
    return true;
  });

  const handleMarkAll = async () => {
    await markAllAsRead();
    success('Semua notifikasi telah ditandai sebagai dibaca.', 'Notifikasi Diperbarui');
  };

  const getNotifBadgeStyle = (type?: string) => {
    switch (type) {
      case 'approval_needed':
        return {
          chip: 'bg-peach text-peach-deep',
          icon: <CheckSquare className="w-5 h-5" />
        };
      case 'approved':
        return {
          chip: 'bg-lime-soft text-lime-deep',
          icon: <CheckCircle2 className="w-5 h-5" />
        };
      case 'revision_requested':
      case 'rejected':
        return {
          chip: 'bg-peach text-peach-deep',
          icon: <AlertCircle className="w-5 h-5" />
        };
      case 'disposition_new':
      case 'disposition_update':
      case 'disposition_done':
        return {
          chip: 'bg-lilac text-lilac-deep',
          icon: <GitBranch className="w-5 h-5" />
        };
      default:
        return {
          chip: 'bg-sky text-sky-deep',
          icon: <Bell className="w-5 h-5" />
        };
    }
  };

  const handleActionClick = (n: any) => {
    markAsRead(n.id);
    if (!onNavigate) return;
    if (n.reference_type === 'outgoing_letter') {
      // Staff does not have access to /persetujuan; route staff to /surat-keluar
      if (user?.role === 'staff') {
        onNavigate('surat-keluar');
      } else {
        onNavigate('persetujuan');
      }
    } else if (n.reference_type === 'disposition' || n.reference_type === 'incoming_letter') {
      onNavigate('disposisi');
    } else {
      onNavigate('surat-masuk');
    }
  };

  return (
    <div className="p-4 sm:p-6 lg:p-7 max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-text flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-full bg-lilac text-lilac-deep flex items-center justify-center shrink-0">
              <Bell className="w-4 h-4" />
            </span>
            <span>Pusat Notifikasi & Pengingat Tugas</span>
          </h1>
          <p className="text-xs sm:text-sm text-muted mt-1">
            Pemberitahuan resmi alur verifikasi surat keluar, disposisi masuk, dan tenggat waktu tugas.
          </p>
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            onClick={handleMarkAll}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-surface border border-border hover:bg-surface-raised text-text text-xs font-semibold transition-colors cursor-pointer shrink-0 self-start sm:self-auto"
          >
            <CheckCheck className="w-4 h-4" />
            <span>Tandai Semua Dibaca</span>
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="bg-surface border border-border rounded-[1.5rem] p-2 flex items-center gap-2 overflow-x-auto text-xs font-semibold">
        <button
          type="button"
          onClick={() => setFilterTab('all')}
          className={`px-4 py-2 rounded-full transition-colors cursor-pointer flex items-center gap-2 whitespace-nowrap ${
            filterTab === 'all'
              ? 'bg-lime text-ink-fixed font-bold'
              : 'text-muted hover:text-text hover:bg-surface-raised'
          }`}
        >
          <span>Semua</span>
          <span
            className={`px-2 py-0.5 rounded-full text-xs font-bold ${
              filterTab === 'all' ? 'bg-ink-fixed/15 text-ink-fixed' : 'bg-surface-raised border border-border text-text'
            }`}
          >
            {notifications.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setFilterTab('unread')}
          className={`px-4 py-2 rounded-full transition-colors cursor-pointer flex items-center gap-2 whitespace-nowrap ${
            filterTab === 'unread'
              ? 'bg-lime text-ink-fixed font-bold'
              : 'text-muted hover:text-text hover:bg-surface-raised'
          }`}
        >
          <span>Belum Dibaca</span>
          <span
            className={`px-2 py-0.5 rounded-full text-xs font-bold ${
              filterTab === 'unread' ? 'bg-ink-fixed text-lime' : 'bg-peach text-peach-deep'
            }`}
          >
            {unreadCount}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setFilterTab('approval')}
          className={`px-4 py-2 rounded-full transition-colors cursor-pointer flex items-center gap-2 whitespace-nowrap ${
            filterTab === 'approval'
              ? 'bg-lime text-ink-fixed font-bold'
              : 'text-muted hover:text-text hover:bg-surface-raised'
          }`}
        >
          <span>Persetujuan Surat</span>
        </button>

        <button
          type="button"
          onClick={() => setFilterTab('disposition')}
          className={`px-4 py-2 rounded-full transition-colors cursor-pointer flex items-center gap-2 whitespace-nowrap ${
            filterTab === 'disposition'
              ? 'bg-lime text-ink-fixed font-bold'
              : 'text-muted hover:text-text hover:bg-surface-raised'
          }`}
        >
          <span>Disposisi</span>
        </button>
      </div>

      {/* Notifications List */}
      <div className="space-y-3">
        {filteredNotifs.length === 0 ? (
          <EmptyState
            icon={Bell}
            title="Tidak ada notifikasi"
            description={
              filterTab === 'unread'
                ? 'Semua notifikasi telah Anda baca.'
                : 'Belum ada pemberitahuan pada kategori ini.'
            }
            actionLabel={filterTab !== 'all' ? 'Lihat Semua Notifikasi' : undefined}
            onAction={filterTab !== 'all' ? () => setFilterTab('all') : undefined}
          />
        ) : (
          filteredNotifs.map(n => {
            const style = getNotifBadgeStyle(n.type);
            return (
              <div
                key={n.id}
                className={`p-4 sm:p-5 rounded-[1.5rem] border transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                  !n.is_read ? 'bg-surface border-lilac-deep/40 ring-1 ring-lilac-deep/25' : 'bg-surface border-border'
                }`}
              >
                <div className="flex items-start gap-3.5">
                  <div
                    className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${style.chip}`}
                  >
                    {style.icon}
                  </div>

                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-xs sm:text-sm font-bold text-text">
                        {n.title}
                      </h3>
                      {!n.is_read && (
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-lilac text-lilac-deep">
                          Baru
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-muted leading-relaxed max-w-2xl">
                      {n.message}
                    </p>
                    <div className="flex items-center gap-1.5 text-xs text-muted font-mono">
                      <Clock className="w-3.5 h-3.5" />
                      <span>{formatDateTimeIndo(n.created_at)}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                  {!n.is_read && (
                    <button
                      type="button"
                      onClick={() => markAsRead(n.id)}
                      className="px-3.5 py-2 rounded-full bg-surface-raised border border-border text-text hover:bg-panel text-xs font-semibold cursor-pointer transition-colors"
                    >
                      Tandai Dibaca
                    </button>
                  )}
                  {onNavigate && (
                    <button
                      type="button"
                      onClick={() => handleActionClick(n)}
                      className="px-4 py-2 rounded-full bg-btn-primary hover:bg-btn-primary-hover text-btn-primary-text text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <span>Buka</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
