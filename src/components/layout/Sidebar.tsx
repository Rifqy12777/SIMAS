import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import {
  LayoutDashboard,
  Mail,
  Send,
  GitBranch,
  CheckSquare,
  Archive,
  BarChart3,
  Users,
  School,
  User,
  LogOut,
  ChevronLeft,
  ChevronRight,
  X
} from 'lucide-react';

interface SidebarProps {
  currentTab: string;
  setCurrentTab: (tab: string) => void;
  collapsed: boolean;
  setCollapsed: (collapsed: boolean) => void;
  isMobileOpen: boolean;
  setIsMobileOpen: (open: boolean) => void;
  onOpenProfile: () => void;
  onOpenLogout: () => void;
}

interface NavItem {
  id: string;
  label: string;
  icon: React.ElementType;
  roles: string[];
  badge?: string;
  badgeColor?: string;
}

interface NavGroup {
  groupTitle: string;
  items: NavItem[];
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentTab,
  setCurrentTab,
  collapsed,
  setCollapsed,
  isMobileOpen,
  setIsMobileOpen,
  onOpenProfile,
  onOpenLogout
}) => {
  const { user } = useAuth();
  const [pendingApprovalCount, setPendingApprovalCount] = useState<number>(0);
  const [activeDispositionCount, setActiveDispositionCount] = useState<number>(0);
  const [schoolShortName, setSchoolShortName] = useState<string>('Sekolah');

  const refreshCounts = useCallback(() => {
    if (!user) return;
    Promise.all([
      api.getOutgoingLetters().catch(() => []),
      api.getDispositions().catch(() => [])
    ]).then(([outgoing, dispositions]) => {
      if (user.role === 'admin') {
        const count = outgoing.filter(
          l =>
            l.status === 'diajukan' ||
            l.status === 'diperiksa_tu' ||
            l.status === 'disetujui'
        ).length;
        setPendingApprovalCount(count);
      } else if (user.role === 'principal') {
        const count = outgoing.filter(
          l => l.status === 'menunggu_persetujuan' || l.status === 'diajukan'
        ).length;
        setPendingApprovalCount(count);
      } else {
        setPendingApprovalCount(0);
      }

      const activeDisp = dispositions.filter(d => d.status !== 'selesai').length;
      setActiveDispositionCount(activeDisp);
    });
  }, [user]);

  useEffect(() => {
    refreshCounts();
  }, [currentTab, user, refreshCounts]);

  useEffect(() => {
    const onRefreshBadges = () => refreshCounts();
    window.addEventListener('simas:refresh-badges', onRefreshBadges);
    return () => window.removeEventListener('simas:refresh-badges', onRefreshBadges);
  }, [refreshCounts]);

  useEffect(() => {
    api
      .getSchoolSettings()
      .then(s => {
        if (s?.school_name) {
          const compact = s.school_name
            .replace(/SEKOLAH MENENGAH KEJURUAN NEGERI/i, 'SMKN')
            .replace(/SEKOLAH MENENGAH ATAS NEGERI/i, 'SMAN');
          setSchoolShortName(compact);
        }
      })
      .catch(() => {});
  }, []);

  const navGroups: NavGroup[] = [
    {
      groupTitle: 'Menu utama',
      items: [
        {
          id: 'dashboard',
          label: 'Dashboard',
          icon: LayoutDashboard,
          roles: ['admin', 'principal', 'staff']
        }
      ]
    },
    {
      groupTitle: 'Pengelolaan surat',
      items: [
        {
          id: 'surat-masuk',
          label: 'Surat Masuk',
          icon: Mail,
          roles: ['admin', 'principal', 'staff']
        },
        {
          id: 'surat-keluar',
          label: 'Surat Keluar',
          icon: Send,
          roles: ['admin', 'principal', 'staff']
        },
        {
          id: 'disposisi',
          label: 'Disposisi Surat',
          icon: GitBranch,
          roles: ['admin', 'principal', 'staff'],
          badge: activeDispositionCount > 0 ? String(activeDispositionCount) : undefined,
          badgeColor: 'bg-lilac text-lilac-deep'
        },
        {
          id: 'persetujuan',
          label: 'Persetujuan Surat',
          icon: CheckSquare,
          roles: ['admin', 'principal'],
          badge: pendingApprovalCount > 0 ? String(pendingApprovalCount) : undefined,
          badgeColor: 'bg-peach text-peach-deep'
        }
      ]
    },
    {
      groupTitle: 'Arsip dan laporan',
      items: [
        {
          id: 'arsip',
          label: 'Arsip Digital',
          icon: Archive,
          roles: ['admin', 'principal', 'staff']
        },
        {
          id: 'laporan',
          label: 'Laporan',
          icon: BarChart3,
          roles: ['admin', 'principal', 'staff']
        }
      ]
    },
    {
      groupTitle: 'Pengaturan',
      items: [
        {
          id: 'pengguna',
          label: 'Pengguna',
          icon: Users,
          roles: ['admin']
        },
        {
          id: 'pengaturan',
          label: 'Pengaturan Sekolah',
          icon: School,
          roles: ['admin']
        }
      ]
    }
  ];

  const handleItemClick = (id: string) => {
    setCurrentTab(id);
    if (isMobileOpen) {
      setIsMobileOpen(false);
    }
  };

  const getRoleName = (role?: string) => {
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

  return (
    <>
      {isMobileOpen && (
        <div
          onClick={() => setIsMobileOpen(false)}
          aria-hidden="true"
          className="fixed inset-0 bg-backdrop backdrop-blur-[2px] z-40 md:hidden transition-opacity"
        />
      )}

      <aside
        aria-label="Navigasi Utama SIMAS"
        className={`fixed md:static inset-y-0 left-0 z-50 bg-sidebar text-[#f2f2ec] border-r border-sidebar-border md:border-r-0 md:rounded-[1.75rem] md:mr-3 md:border md:border-sidebar-border flex flex-col transition-all duration-200 ease-in-out shrink-0 select-none ${
          isMobileOpen ? 'translate-x-0 w-72' : '-translate-x-full md:translate-x-0'
        } ${collapsed ? 'md:w-20' : 'md:w-64'}`}
      >
        {/* Brand Header */}
        <div className="h-16 flex items-center justify-between px-4">
          <div className="flex items-center gap-3 overflow-hidden">
            <div className="w-10 h-10 rounded-full bg-sidebar-hover flex items-center justify-center shrink-0">
              <School className="w-5 h-5 text-lime" />
            </div>
            {(!collapsed || isMobileOpen) && (
              <div className="truncate">
                <span className="text-base font-extrabold text-[#f2f2ec] tracking-tight block leading-none">
                  SIMAS
                </span>
                <span className="text-xs text-[#f2f2ec]/75 font-medium tracking-tight block mt-1 truncate">
                  {schoolShortName}
                </span>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setCollapsed(!collapsed)}
            aria-label={collapsed ? 'Perluas sidebar navigasi' : 'Ciutkan sidebar navigasi'}
            className="hidden md:flex w-8 h-8 items-center justify-center text-[#f2f2ec]/75 hover:text-[#f2f2ec] rounded-full hover:bg-sidebar-hover transition-colors cursor-pointer shrink-0"
            title={collapsed ? 'Perluas Sidebar' : 'Ciutkan Sidebar'}
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => setIsMobileOpen(false)}
            aria-label="Tutup menu navigasi"
            className="md:hidden w-8 h-8 flex items-center justify-center text-[#f2f2ec]/75 hover:text-[#f2f2ec] rounded-full hover:bg-sidebar-hover transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Grouped Navigation List */}
        <nav className="flex-1 py-3 px-3 space-y-5 overflow-y-auto overflow-x-hidden">
          {navGroups.map((group, gIdx) => {
            const filteredItems = group.items.filter(
              item => user && item.roles.includes(user.role)
            );
            if (filteredItems.length === 0) return null;

            return (
              <div key={gIdx} className="space-y-1">
                {!collapsed || isMobileOpen ? (
                  <div className="px-3 pb-1 text-xs font-semibold text-[#a8a8bd]">
                    {group.groupTitle}
                  </div>
                ) : (
                  <div className="w-8 mx-auto border-t border-sidebar-border my-2" />
                )}

                {filteredItems.map(item => {
                  const Icon = item.icon;
                  const isActive =
                    currentTab === item.id ||
                    (item.id === 'arsip' && currentTab === 'arsip-digital') ||
                    (item.id === 'laporan' && currentTab === 'laporan-rekap') ||
                    (item.id === 'pengaturan' && currentTab === 'pengaturan-sekolah');

                  return (
                    <button
                      type="button"
                      key={item.id}
                      onClick={() => handleItemClick(item.id)}
                      className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-full text-sm transition-colors group cursor-pointer ${
                        isActive
                          ? 'bg-lime text-ink-fixed font-semibold'
                          : 'text-[#f2f2ec]/85 hover:text-[#f2f2ec] hover:bg-sidebar-hover font-medium'
                      }`}
                      title={collapsed && !isMobileOpen ? item.label : undefined}
                      aria-current={isActive ? 'page' : undefined}
                    >
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          isActive ? 'text-ink-fixed' : 'text-[#f2f2ec]/75 group-hover:text-[#f2f2ec]'
                        }`}
                      />

                      {(!collapsed || isMobileOpen) && (
                        <div className="flex items-center justify-between w-full overflow-hidden gap-2">
                          <span className="truncate">{item.label}</span>
                          {item.badge && (
                            <span
                              className={`text-xs px-2 py-0.5 rounded-full font-bold tabular-nums shrink-0 ${
                                isActive
                                  ? 'bg-ink-fixed text-lime'
                                  : item.badgeColor || 'bg-peach text-peach-deep'
                              }`}
                            >
                              {item.badge}
                            </span>
                          )}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </nav>

        {/* Bottom Section: Profil Saya & Keluar */}
        <div className="p-3 space-y-1.5 border-t border-sidebar-border">
          <button
            type="button"
            onClick={() => {
              onOpenProfile();
              if (isMobileOpen) setIsMobileOpen(false);
            }}
            className="w-full flex items-center gap-3 px-2.5 py-2 rounded-full text-sm text-[#f2f2ec]/90 hover:text-[#f2f2ec] hover:bg-sidebar-hover transition-colors cursor-pointer group"
            title={collapsed && !isMobileOpen ? 'Profil Saya' : undefined}
          >
            <div className="w-8 h-8 rounded-full bg-sidebar-hover text-lime flex items-center justify-center font-bold text-xs shrink-0 group-hover:bg-lime group-hover:text-ink-fixed transition-colors">
              <User className="w-4 h-4" />
            </div>
            {(!collapsed || isMobileOpen) && (
              <div className="text-left truncate flex-1 min-w-0">
                <span className="font-semibold text-[#f2f2ec] block text-xs truncate">
                  Profil Saya
                </span>
                <span className="text-xs text-[#a8a8bd] block truncate">
                  {getRoleName(user?.role)}
                </span>
              </div>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              onOpenLogout();
              if (isMobileOpen) setIsMobileOpen(false);
            }}
            className="w-full flex items-center gap-3 px-2.5 py-2 rounded-full text-sm text-[#fdba8c] hover:bg-[#fdba8c]/15 hover:text-[#fdba8c] transition-colors cursor-pointer group"
            title={collapsed && !isMobileOpen ? 'Keluar' : undefined}
          >
            <div className="w-8 h-8 rounded-full bg-sidebar-hover text-[#fdba8c] flex items-center justify-center font-bold text-xs shrink-0 group-hover:bg-[#fdba8c] group-hover:text-ink-fixed transition-colors">
              <LogOut className="w-4 h-4" />
            </div>
            {(!collapsed || isMobileOpen) && (
              <span className="font-semibold text-xs">Keluar</span>
            )}
          </button>
        </div>
      </aside>
    </>
  );
};
