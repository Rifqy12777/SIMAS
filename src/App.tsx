import React, { useState, useEffect, Suspense, lazy } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider, useToast } from './context/ToastContext';
import { ThemeProvider } from './context/ThemeContext';
import { Navbar } from './components/layout/Navbar';
import { Sidebar } from './components/layout/Sidebar';
import { DashboardPage } from './pages/DashboardPage';
import { IncomingLettersPage } from './pages/IncomingLettersPage';
import { DispositionsPage } from './pages/DispositionsPage';
import { OutgoingLettersPage } from './pages/OutgoingLettersPage';
import { ApprovalPage } from './pages/ApprovalPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { LoginPage } from './pages/LoginPage';
import { UserProfileModal } from './components/profile/UserProfileModal';
import { GlobalSearchModal } from './components/search/GlobalSearchModal';
import { LogoutConfirmModal } from './components/layout/LogoutConfirmModal';
import { PageSkeleton } from './components/common/SkeletonLoaders';
import { LayoutDashboard, Mail, Bell, User } from 'lucide-react';
import { api } from './services/api';
import { SchoolSettings } from './types';

// Lazy load secondary/heavy pages for faster initial render
const ArchivesPage = lazy(() => import('./pages/ArchivesPage').then(m => ({ default: m.ArchivesPage })));
const ReportsPage = lazy(() => import('./pages/ReportsPage').then(m => ({ default: m.ReportsPage })));
const TemplatesPage = lazy(() => import('./pages/TemplatesPage').then(m => ({ default: m.TemplatesPage })));
const UsersPage = lazy(() => import('./pages/UsersPage').then(m => ({ default: m.UsersPage })));
const SchoolSettingsPage = lazy(() =>
  import('./pages/SchoolSettingsPage').then(m => ({ default: m.SchoolSettingsPage }))
);
const AuditLogPage = lazy(() => import('./pages/AuditLogPage').then(m => ({ default: m.AuditLogPage })));

const MainLayout: React.FC = () => {
  const { user, authLoading, unreadCount, logout } = useAuth();
  const { success } = useToast();

  // Initialize current tab from URL query param (?tab=...) for browser back/forward support
  const [currentTab, setCurrentTab] = useState<string>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return params.get('tab') || 'dashboard';
    } catch {
      return 'dashboard';
    }
  });

  const [collapsed, setCollapsed] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [dispositionLetterId, setDispositionLetterId] = useState<string | null>(null);

  // Modal states
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isLogoutOpen, setIsLogoutOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  // School settings for profile & layout
  const [schoolSettings, setSchoolSettings] = useState<SchoolSettings | null>(null);

  useEffect(() => {
    api.getSchoolSettings().then(setSchoolSettings).catch(() => {});
  }, [user?.id]);

  // Sync tab with browser URL history
  useEffect(() => {
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.get('tab') !== currentTab) {
        url.searchParams.set('tab', currentTab);
        window.history.pushState({ tab: currentTab }, '', url.toString());
      }
    } catch (e) {
      console.error(e);
    }
  }, [currentTab]);

  // Handle browser back and forward button
  useEffect(() => {
    const handlePopState = (e: PopStateEvent) => {
      if (e.state?.tab) {
        setCurrentTab(e.state.tab);
      } else {
        const params = new URLSearchParams(window.location.search);
        setCurrentTab(params.get('tab') || 'dashboard');
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Global Ctrl+K / Cmd+K shortcut for quick search
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchOpen(prev => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  if (authLoading) {
    return (
      <div className="min-h-screen bg-frame flex items-center justify-center p-6">
        <div className="bg-surface border border-border rounded-[1.5rem] px-8 py-7 flex flex-col items-center gap-3 text-center">
          <div className="w-8 h-8 border-2 border-text border-t-lime rounded-full animate-spin" />
          <div>
            <p className="text-sm font-bold text-text">Memuat SIMAS</p>
            <p className="text-xs text-muted mt-0.5">Memverifikasi sesi pengguna...</p>
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    return <LoginPage onSuccess={() => setCurrentTab('dashboard')} />;
  }

  const handleNavigateToDisposition = (letterId: string) => {
    setDispositionLetterId(letterId);
    setCurrentTab('disposisi');
  };

  const handleLogout = async () => {
    await logout();
    setIsLogoutOpen(false);
    success('Anda telah berhasil keluar dari sistem.', 'Sesi Berakhir');
  };

  const renderContent = () => {
    switch (currentTab) {
      case 'dashboard':
        return <DashboardPage onNavigate={setCurrentTab} />;
      case 'surat-masuk':
        return <IncomingLettersPage onNavigateToDisposition={handleNavigateToDisposition} />;
      case 'surat-keluar':
        return <OutgoingLettersPage />;
      case 'disposisi':
        return <DispositionsPage initialIncomingLetterId={dispositionLetterId} />;
      case 'persetujuan':
        return user.role === 'admin' || user.role === 'principal' ? (
          <ApprovalPage />
        ) : (
          <DashboardPage onNavigate={setCurrentTab} />
        );
      case 'template-surat':
        return <TemplatesPage />;
      case 'arsip':
      case 'arsip-digital':
        return <ArchivesPage />;
      case 'laporan':
      case 'laporan-rekap':
        return <ReportsPage />;
      case 'notifikasi':
        return <NotificationsPage onNavigate={setCurrentTab} />;
      case 'pengguna':
        return user.role === 'admin' ? <UsersPage /> : <DashboardPage onNavigate={setCurrentTab} />;
      case 'pengaturan':
      case 'pengaturan-sekolah':
        return user.role === 'admin' ? <SchoolSettingsPage /> : <DashboardPage onNavigate={setCurrentTab} />;
      case 'audit-log':
        return user.role === 'admin' ? <AuditLogPage /> : <DashboardPage onNavigate={setCurrentTab} />;
      default:
        return <DashboardPage onNavigate={setCurrentTab} />;
    }
  };

  return (
    <div className="flex h-dvh w-full max-w-full overflow-hidden bg-frame md:p-3 font-sans antialiased text-text">
      {/* Sidebar for Desktop & Mobile Drawer */}
      <Sidebar
        currentTab={currentTab}
        setCurrentTab={tab => {
          setDispositionLetterId(null);
          setCurrentTab(tab);
        }}
        collapsed={collapsed}
        setCollapsed={setCollapsed}
        isMobileOpen={isMobileOpen}
        setIsMobileOpen={setIsMobileOpen}
        onOpenProfile={() => setIsProfileOpen(true)}
        onOpenLogout={() => setIsLogoutOpen(true)}
      />

      {/* Floating Content Panel */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden relative bg-panel md:rounded-[2rem] md:border md:border-border">
        <Navbar
          currentTab={currentTab}
          onNavigate={setCurrentTab}
          onToggleSidebar={() => {
            if (window.innerWidth < 768) {
              setIsMobileOpen(!isMobileOpen);
            } else {
              setCollapsed(!collapsed);
            }
          }}
          onOpenSearch={() => setIsSearchOpen(true)}
          onOpenProfile={() => setIsProfileOpen(true)}
          onOpenLogout={() => setIsLogoutOpen(true)}
        />

        <main className="flex-1 overflow-y-auto overflow-x-hidden pb-[calc(5.25rem+env(safe-area-inset-bottom))] md:pb-6">
          <Suspense
            fallback={
              <div className="p-4 sm:p-6 max-w-[1600px] mx-auto">
                <PageSkeleton />
              </div>
            }
          >
            {renderContent()}
          </Suspense>
        </main>

        {/* Mobile Bottom Navigation Bar */}
        <nav
          aria-label="Navigasi cepat seluler"
          className="md:hidden fixed bottom-0 left-0 right-0 min-h-16 pb-[env(safe-area-inset-bottom)] bg-sidebar border-t border-sidebar-border text-[#f2f2ec] z-30 flex items-center justify-around px-1"
        >
          <button
            type="button"
            onClick={() => setCurrentTab('dashboard')}
            aria-label="Beranda"
            className={`flex flex-col items-center justify-center gap-0.5 px-3 py-1.5 rounded-full cursor-pointer transition-colors ${
              currentTab === 'dashboard' ? 'text-lime' : 'text-[#f2f2ec]/75 hover:text-[#f2f2ec]'
            }`}
          >
            <LayoutDashboard className="w-4 h-4" />
            <span className="text-xs font-semibold">Beranda</span>
          </button>

          <button
            type="button"
            onClick={() => setCurrentTab('surat-masuk')}
            aria-label="Surat Masuk dan Keluar"
            className={`flex flex-col items-center justify-center gap-0.5 px-3 py-1.5 rounded-full cursor-pointer transition-colors ${
              currentTab === 'surat-masuk' || currentTab === 'surat-keluar'
                ? 'text-lime'
                : 'text-[#f2f2ec]/75 hover:text-[#f2f2ec]'
            }`}
          >
            <Mail className="w-4 h-4" />
            <span className="text-xs font-semibold">Surat</span>
          </button>

          <button
            type="button"
            onClick={() => setCurrentTab('notifikasi')}
            aria-label={`Notifikasi${unreadCount > 0 ? ` (${unreadCount} belum dibaca)` : ''}`}
            className={`flex flex-col items-center justify-center gap-0.5 px-3 py-1.5 rounded-full relative cursor-pointer transition-colors ${
              currentTab === 'notifikasi' ? 'text-lime' : 'text-[#f2f2ec]/75 hover:text-[#f2f2ec]'
            }`}
          >
            <div className="relative">
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 bg-peach text-peach-deep text-xs leading-none rounded-full flex items-center justify-center font-bold tabular-nums">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </div>
            <span className="text-xs font-semibold">Notifikasi</span>
          </button>

          <button
            type="button"
            onClick={() => setIsProfileOpen(true)}
            aria-label="Profil Saya"
            className="flex flex-col items-center justify-center gap-0.5 px-3 py-1.5 rounded-full text-[#f2f2ec]/75 hover:text-[#f2f2ec] cursor-pointer transition-colors"
          >
            <User className="w-4 h-4" />
            <span className="text-xs font-semibold">Profil</span>
          </button>
        </nav>
      </div>

      {/* Global Modals */}
      <UserProfileModal
        isOpen={isProfileOpen}
        user={user}
        settings={schoolSettings}
        onClose={() => setIsProfileOpen(false)}
      />

      <LogoutConfirmModal
        isOpen={isLogoutOpen}
        onClose={() => setIsLogoutOpen(false)}
        onConfirm={handleLogout}
        userName={user.full_name}
      />

      <GlobalSearchModal
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        onNavigate={tab => {
          setCurrentTab(tab);
          setIsSearchOpen(false);
        }}
      />
    </div>
  );
};

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <MainLayout />
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
