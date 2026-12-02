import React, { useState } from 'react';
import { User, SchoolSettings } from '../../types';
import { api } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { useTheme, ThemePreference } from '../../context/ThemeContext';
import {
  X,
  Mail,
  Phone,
  Building2,
  Shield,
  Calendar,
  School,
  KeyRound,
  Loader2,
  Sun,
  Moon,
  Monitor
} from 'lucide-react';
import { formatDateIndo } from '../../utils/formatters';

interface UserProfileModalProps {
  isOpen: boolean;
  user: User | null;
  settings?: SchoolSettings | null;
  onClose: () => void;
}

const THEME_OPTIONS: { id: ThemePreference; label: string; icon: React.ElementType }[] = [
  { id: 'light', label: 'Terang', icon: Sun },
  { id: 'dark', label: 'Gelap', icon: Moon },
  { id: 'system', label: 'Ikuti sistem', icon: Monitor }
];

export const UserProfileModal: React.FC<UserProfileModalProps> = ({
  isOpen,
  user,
  settings,
  onClose
}) => {
  const { success, warning, error } = useToast();
  const { theme, setTheme } = useTheme();
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  if (!isOpen || !user) return null;

  const getRoleBadge = (role: string) => {
    switch (role) {
      case 'admin':
        return { label: 'Administrator Tata Usaha', cls: 'bg-sky text-sky-deep' };
      case 'principal':
        return { label: 'Kepala Sekolah (Pimpinan)', cls: 'bg-peach text-peach-deep' };
      case 'staff':
      default:
        return { label: 'Guru / Tenaga Pendidik', cls: 'bg-lime-soft text-lime-deep' };
    }
  };

  const badge = getRoleBadge(user.role);

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!oldPassword || !newPassword) {
      warning('Lengkapi kata sandi lama dan kata sandi baru.', 'Form Belum Lengkap');
      return;
    }
    if (newPassword.length < 6) {
      warning('Kata sandi baru minimal 6 karakter.', 'Kata Sandi Terlalu Pendek');
      return;
    }
    if (newPassword !== confirmPassword) {
      warning('Konfirmasi kata sandi baru tidak cocok.', 'Periksa Kembali');
      return;
    }
    try {
      setSavingPassword(true);
      await api.changePassword({ old_password: oldPassword, new_password: newPassword });
      success('Kata sandi Anda berhasil diperbarui.', 'Kata Sandi Diubah');
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setShowPasswordForm(false);
    } catch (err: any) {
      error(err.message || 'Gagal memperbarui kata sandi.', 'Gagal');
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-backdrop backdrop-blur-[2px] flex items-start sm:items-center justify-center p-3 sm:p-4 overflow-y-auto"
    >
      <div
        onClick={e => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-modal-title"
        className="bg-surface border border-border rounded-[1.5rem] max-w-lg w-full overflow-hidden my-auto"
      >
        {/* Banner Top */}
        <div className="h-24 bg-sidebar relative p-5 flex justify-between items-start gap-2">
          <div className="text-[#f2f2ec] text-xs flex items-center gap-2 font-semibold min-w-0">
            <School className="w-4 h-4 text-lime shrink-0" />
            <span className="truncate">{settings?.school_name || 'SMK NEGERI 46 JAKARTA'}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup profil pengguna"
            className="text-[#f2f2ec]/80 hover:text-[#f2f2ec] p-1.5 rounded-full hover:bg-white/10 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Profile Card Body */}
        <div className="px-6 pb-6 relative pt-0">
          {/* Avatar overlap */}
          <div className="-mt-11 mb-4 flex items-end justify-between gap-2">
            <div className="w-20 h-20 rounded-full bg-surface p-1.5">
              <div className="w-full h-full rounded-full bg-lilac text-lilac-deep flex items-center justify-center font-bold text-2xl">
                {user.full_name?.charAt(0) || 'U'}
              </div>
            </div>
            <span className={`px-3 py-1 rounded-full text-xs font-semibold ${badge.cls}`}>
              {badge.label}
            </span>
          </div>

          <div>
            <h3 id="profile-modal-title" className="text-lg font-bold text-text leading-tight">
              {user.full_name}
            </h3>
            <p className="text-xs text-muted font-mono mt-0.5">
              NIP: {user.nip || 'Belum Terdaftar'}
            </p>
          </div>

          {/* Details Grid */}
          <div className="mt-5 space-y-3 bg-surface-raised p-4 rounded-[1.25rem] text-xs border border-border">
            <div className="flex items-center gap-3 text-text">
              <Building2 className="w-4 h-4 text-muted shrink-0" />
              <div className="flex-1">
                <span className="text-xs text-muted block font-semibold">
                  Satuan Kerja / Unit
                </span>
                <span className="font-semibold text-text">
                  {user.department || 'Administrasi Sekolah'}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3 text-text">
              <Mail className="w-4 h-4 text-muted shrink-0" />
              <div className="flex-1">
                <span className="text-xs text-muted block font-semibold">
                  Email Kedinasan
                </span>
                <span className="font-semibold text-text">{user.email}</span>
              </div>
            </div>

            <div className="flex items-center gap-3 text-text">
              <Phone className="w-4 h-4 text-muted shrink-0" />
              <div className="flex-1">
                <span className="text-xs text-muted block font-semibold">
                  Nomor Telepon
                </span>
                <span className="font-semibold text-text">{user.phone || '-'}</span>
              </div>
            </div>

            <div className="flex items-center gap-3 text-text">
              <Shield className="w-4 h-4 text-muted shrink-0" />
              <div className="flex-1">
                <span className="text-xs text-muted block font-semibold">
                  Hak Akses Sistem
                </span>
                <span className="font-semibold text-text capitalize">{user.role}</span>
              </div>
            </div>

            <div className="flex items-center gap-3 text-text">
              <Calendar className="w-4 h-4 text-muted shrink-0" />
              <div className="flex-1">
                <span className="text-xs text-muted block font-semibold">
                  Terdaftar Sejak
                </span>
                <span className="font-semibold text-text">
                  {user.created_at ? formatDateIndo(user.created_at) : 'Tahun Ajaran 2025/2026'}
                </span>
              </div>
            </div>
          </div>

          {/* Theme Preference Selector */}
          <div className="mt-4 p-3.5 rounded-[1.25rem] bg-surface-raised border border-border">
            <div className="text-xs font-bold text-text mb-2">Tema Tampilan</div>
            <div
              className="grid grid-cols-3 gap-1.5"
              role="group"
              aria-label="Pilih tema tampilan aplikasi"
            >
              {THEME_OPTIONS.map(opt => {
                const Icon = opt.icon;
                const active = theme === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setTheme(opt.id)}
                    className={`flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-lime text-ink-fixed'
                        : 'bg-surface text-text border border-border hover:bg-panel'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Change Password Section */}
          <div className="mt-4">
            <button
              type="button"
              onClick={() => setShowPasswordForm(v => !v)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-lilac-deep hover:text-text cursor-pointer"
            >
              <KeyRound className="w-4 h-4" />
              <span>{showPasswordForm ? 'Tutup Form Ubah Kata Sandi' : 'Ubah Kata Sandi Akun'}</span>
            </button>

            {showPasswordForm && (
              <form
                onSubmit={handlePasswordSubmit}
                className="mt-3 p-4 rounded-[1.25rem] bg-surface-raised border border-border space-y-3 text-xs"
              >
                <div>
                  <label className="block text-text font-semibold mb-1.5">Kata Sandi Saat Ini *</label>
                  <input
                    type="password"
                    required
                    value={oldPassword}
                    onChange={e => setOldPassword(e.target.value)}
                    placeholder="Masukkan kata sandi saat ini"
                    className="w-full px-4 py-2.5 rounded-full bg-surface text-text placeholder:text-muted border border-border focus:outline-none focus:border-lilac-deep"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-text font-semibold mb-1.5">Kata Sandi Baru *</label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={newPassword}
                      onChange={e => setNewPassword(e.target.value)}
                      placeholder="Min. 6 karakter"
                      className="w-full px-4 py-2.5 rounded-full bg-surface text-text placeholder:text-muted border border-border focus:outline-none focus:border-lilac-deep"
                    />
                  </div>
                  <div>
                    <label className="block text-text font-semibold mb-1.5">Konfirmasi Sandi Baru *</label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={confirmPassword}
                      onChange={e => setConfirmPassword(e.target.value)}
                      placeholder="Ulangi sandi baru"
                      className="w-full px-4 py-2.5 rounded-full bg-surface text-text placeholder:text-muted border border-border focus:outline-none focus:border-lilac-deep"
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowPasswordForm(false)}
                    disabled={savingPassword}
                    className="px-4 py-2 rounded-full bg-surface border border-border text-text font-semibold hover:bg-panel cursor-pointer disabled:opacity-50"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={savingPassword}
                    className="px-4 py-2 rounded-full bg-btn-primary hover:bg-btn-primary-hover text-btn-primary-text font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {savingPassword && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>Simpan Kata Sandi</span>
                  </button>
                </div>
              </form>
            )}
          </div>

          <div className="mt-6 flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 bg-btn-primary hover:bg-btn-primary-hover text-btn-primary-text rounded-full text-xs font-semibold transition-colors cursor-pointer"
            >
              Tutup Profil
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
