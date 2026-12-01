import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../../context/AuthContext';
import {
  Menu,
  Search,
  Bell,
  ChevronDown,
  LogOut,
  User,
  ChevronRight,
  Command
} from 'lucide-react';
import { formatDateTimeIndo } from '../../utils/formatters';

interface NavbarProps {
  currentTab: string;
  onNavigate: (tab: string) => void;
  onToggleSidebar?: () => void;
  onOpenSearch: () => void;
  onOpenProfile: () => void;
  onOpenLogout: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentTab,
  onNavigate,
  onToggleSidebar,
  onOpenSearch,
  onOpenProfile,
  onOpenLogout
}) => {
  const { user, notifications, unreadCount, markAsRead, markAllAsRead } = useAuth();
  const [showNotifMenu, setShowNotifMenu] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setShowNotifMenu(false);
      }
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setShowUserMenu(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowNotifMenu(false);
        setShowUserMenu(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const getRoleLabel = (role?: string) => {
    switch (role) {
      case 'admin':
        return 'Admin / TU';
      case 'principal':
        return 'Kepala Sekolah';
      case 'staff':
      default:
        return 'Guru / Staf';
    }
  };

  const getBreadcrumb = (tab: string) => {
    switch (tab) {
      case 'dashboard':
        return { group: 'Menu utama', page: 'Dashboard' };
      case 'surat-masuk':
        return { group: 'Pengelolaan surat', page: 'Surat Masuk' };
      case 'surat-keluar':
        return { group: 'Pengelolaan surat', page: 'Surat Keluar' };
      case 'disposisi':
        return { group: 'Pengelolaan surat', page: 'Disposisi Surat' };
      case 'persetujuan':
        return { group: 'Pengelolaan surat', page: 'Persetujuan Surat' };
      case 'template-surat':
        return { group: 'Pengelolaan surat', page: 'Template Surat' };
      case 'arsip':
      case 'arsip-digital':
        return { group: 'Arsip dan laporan', page: 'Arsip Digital' };
      case 'laporan':
      case 'laporan-rekap':
        return { group: 'Arsip dan laporan', page: 'Laporan' };
      case 'pengguna':
        return { group: 'Pengaturan', page: 'Pengguna' };
      case 'pengaturan':
      case 'pengaturan-sekolah':
        return { group: 'Pengaturan', page: 'Pengaturan Sekolah' };
      case 'notifikasi':
        return { group: 'Pemberitahuan', page: 'Notifikasi' };
      case 'audit-log':
        return { group: 'Pengaturan', page: 'Audit Trail' };
      default:
        return { group: 'Menu utama', page: 'Dashboard' };
    }
  };

  const breadcrumb = getBreadcrumb(currentTab);

  return (
    <header className="sticky top-0 z-30 h-16 bg-canvas/95 backdrop-blur-xs px-3 sm:px-6 flex items-center justify-between gap-3">
      {/* Left: Hamburger & Dynamic Breadcrumb */}
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onClick={onToggleSidebar}
          aria-label="Buka atau tutup sidebar navigasi"
          className="w-10 h-10 rounded-full bg-white text-ink hover:bg-white/80 flex items-center justify-center transition-colors cursor-pointer shrink-0"
          title="Buka / Tutup Sidebar"
        >
          <Menu className="w-5 h-5" />
        </button>

        <nav className="flex items-center gap-1.5 text-xs truncate" aria-label="Breadcrumb">
          <span className="font-bold text-ink hidden sm:inline">SIMAS</span>
          <ChevronRight className="w-3.5 h-3.5 text-ink/50 hidden sm:inline shrink-0" />
          <span className="text-ink/75 font-medium hidden md:inline truncate">
            {breadcrumb.group}
          </span>
          <ChevronRight className="w-3.5 h-3.5 text-ink/50 hidden md:inline shrink-0" />
          <span className="font-semibold text-lime bg-ink px-3.5 py-1 rounded-full text-xs truncate">
            {breadcrumb.page}
          </span>
        </nav>
      </div>

      {/* Center: Global Search Trigger Bar */}
      <div className="hidden lg:flex flex-1 max-w-md mx-2">
        <button
          type="button"
          onClick={onOpenSearch}
          aria-label="Buka pencarian surat global"
          className="w-full flex items-center justify-between px-4 py-2 rounded-full bg-white hover:bg-white/90 text-ink/75 hover:text-ink transition-colors text-xs cursor-pointer group"
        >
          <div className="flex items-center gap-2.5 truncate">
            <Search className="w-4 h-4 text-ink/60 group-hover:text-lilac-deep transition-colors shrink-0" />
            <span className="truncate font-medium">
              Cari surat masuk, surat keluar, atau disposisi...
            </span>
          </div>
          <kbd className="hidden xl:inline-flex items-center gap-0.5 text-xs font-mono font-semibold bg-canvas px-2 py-0.5 rounded-full text-ink shrink-0">
            <Command className="w-3 h-3" /> K
          </kbd>
        </button>
      </div>

      {/* Right Controls: Mobile Search, Notification, User Profile */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenSearch}
          aria-label="Buka pencarian global"
          className="lg:hidden w-10 h-10 rounded-full bg-white text-ink hover:bg-white/80 flex items-center justify-center transition-colors cursor-pointer"
          title="Pencarian Global"
        >
          <Search className="w-4 h-4" />
        </button>

        {/* Notification Bell */}
        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={() => {
              setShowNotifMenu(!showNotifMenu);
              setShowUserMenu(false);
            }}
            aria-label={`Pusat pemberitahuan${unreadCount > 0 ? `, ${unreadCount} belum dibaca` : ''}`}
            aria-expanded={showNotifMenu}
            className="relative w-10 h-10 rounded-full bg-white text-ink hover:bg-white/80 flex items-center justify-center transition-colors cursor-pointer"
            title="Pusat Pemberitahuan"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-5 h-5 px-1 bg-peach text-peach-deep text-xs font-bold rounded-full flex items-center justify-center ring-2 ring-canvas tabular-nums">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {showNotifMenu && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-[1.5rem] shadow-lg ring-1 ring-ink/10 overflow-hidden z-50">
              <div className="px-4 py-3.5 bg-canvas flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-ink">Pemberitahuan</span>
                  {unreadCount > 0 && (
                    <span className="text-xs bg-peach text-peach-deep px-2 py-0.5 rounded-full font-semibold tabular-nums">
                      {unreadCount} baru
                    </span>
                  )}
                </div>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={() => markAllAsRead()}
                    className="text-xs text-lilac-deep font-semibold cursor-pointer hover:underline"
                  >
                    Tandai semua dibaca
                  </button>
                )}
              </div>

              <div className="max-h-72 overflow-y-auto divide-y divide-ink/5">
                {notifications.length === 0 ? (
                  <div className="p-6 text-center text-xs text-ink/75">
                    Tidak ada notifikasi baru saat ini.
                  </div>
                ) : (
                  notifications.map(n => (
                    <button
                      type="button"
                      key={n.id}
                      onClick={() => markAsRead(n.id)}
                      className={`w-full text-left p-3.5 text-xs cursor-pointer hover:bg-canvas/70 transition-colors block ${
                        !n.is_read ? 'bg-lilac/30' : ''
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-bold text-ink">{n.title}</span>
                        {!n.is_read && (
                          <span className="text-xs font-semibold bg-lilac text-lilac-deep px-2 py-0.5 rounded-full shrink-0">
                            Baru
                          </span>
                        )}
                      </div>
                      <p className="text-ink/80 mt-1 leading-relaxed text-xs">{n.message}</p>
                      <span className="text-xs text-ink/70 mt-1.5 block font-mono tabular-nums">
                        {formatDateTimeIndo(n.created_at)}
                      </span>
                    </button>
                  ))
                )}
              </div>

              <div className="p-3 bg-canvas text-center">
                <button
                  type="button"
                  onClick={() => {
                    onNavigate('notifikasi');
                    setShowNotifMenu(false);
                  }}
                  className="text-xs text-lilac-deep font-semibold hover:underline cursor-pointer"
                >
                  Lihat Semua Notifikasi &rarr;
                </button>
              </div>
            </div>
          )}
        </div>

        {/* User Profile Menu */}
        <div className="relative" ref={userMenuRef}>
          <button
            type="button"
            onClick={() => {
              setShowUserMenu(!showUserMenu);
              setShowNotifMenu(false);
            }}
            aria-label="Menu profil pengguna"
            aria-expanded={showUserMenu}
            className="flex items-center gap-2.5 p-1 pr-3 rounded-full bg-white hover:bg-white/80 transition-colors text-left cursor-pointer"
          >
            <div className="w-8 h-8 rounded-full bg-lilac text-lilac-deep flex items-center justify-center font-bold text-xs shrink-0">
              {user?.full_name?.charAt(0) || 'U'}
            </div>
            <div className="hidden sm:block text-left max-w-[150px]">
              <div className="text-xs font-bold text-ink leading-tight truncate">
                {user?.full_name || 'Pengguna SIMAS'}
              </div>
              <div className="text-xs text-ink/75 font-medium leading-tight mt-0.5 truncate">
                {getRoleLabel(user?.role)}
              </div>
            </div>
            <ChevronDown className="w-4 h-4 text-ink/70 shrink-0" />
          </button>

          {showUserMenu && (
            <div className="absolute right-0 mt-2 w-64 bg-white rounded-[1.5rem] shadow-lg ring-1 ring-ink/10 overflow-hidden z-50 p-2.5">
              <div className="px-3.5 py-3 bg-canvas rounded-[1rem] mb-2">
                <div className="text-xs font-bold text-ink truncate">{user?.full_name}</div>
                <div className="text-xs text-ink/75 font-mono mt-0.5">
                  NIP: {user?.nip || '-'}
                </div>
                <div className="text-xs text-lilac-deep font-semibold mt-0.5 truncate">
                  {user?.department}
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  onOpenProfile();
                  setShowUserMenu(false);
                }}
                className="w-full flex items-center gap-2.5 px-3.5 py-2 rounded-full text-xs font-semibold text-ink hover:bg-canvas transition-colors cursor-pointer"
              >
                <User className="w-4 h-4 text-ink/75" />
                <span>Lihat Profil Saya</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowUserMenu(false);
                  onOpenLogout();
                }}
                className="w-full flex items-center gap-2.5 px-3.5 py-2 mt-1 rounded-full text-xs font-semibold text-peach-deep hover:bg-peach transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4 text-peach-deep" />
                <span>Keluar Sesi</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
