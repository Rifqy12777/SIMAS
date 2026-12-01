import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { School, Eye, EyeOff, AlertCircle, Info } from 'lucide-react';

interface LoginPageProps {
  onSuccess: () => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onSuccess }) => {
  const { login, sessionNotice, clearSessionNotice } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [showForgotHelp, setShowForgotHelp] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [schoolName, setSchoolName] = useState('SIMAS');

  useEffect(() => {
    api
      .getSchoolSettings()
      .then(s => {
        if (s?.school_name) {
          setSchoolName(s.school_name);
        }
      })
      .catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    clearSessionNotice();
    setLoading(true);

    try {
      const res = await api.login({ username: username.trim(), password });
      login(res.user, res.token);
      onSuccess();
    } catch (err: any) {
      setErrorMsg(err.message || 'Login gagal. Periksa kembali username dan kata sandi Anda.');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickFill = (role: 'admin' | 'principal' | 'staff') => {
    if (!import.meta.env.DEV) return;
    setErrorMsg('');
    if (role === 'admin') {
      setUsername('admin_tu');
      setPassword('password123');
    } else if (role === 'principal') {
      setUsername('kepala_sekolah');
      setPassword('password123');
    } else {
      setUsername('guru_staf');
      setPassword('password123');
    }
  };

  return (
    <div className="min-h-screen w-full flex flex-col lg:flex-row bg-canvas font-sans selection:bg-lime selection:text-ink">
      {/* Left Column: Solid Ink Brand Panel with Lime & Lilac School Illustration */}
      <div className="lg:w-1/2 bg-ink text-white p-8 sm:p-12 lg:p-16 flex flex-col justify-between">
        {/* Brand Header */}
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-full bg-ink-soft flex items-center justify-center shrink-0">
            <School className="w-5 h-5 text-lime" />
          </div>
          <div className="min-w-0">
            <h1 className="text-xl font-extrabold tracking-tight text-white leading-none">
              SIMAS
            </h1>
            <p className="text-xs text-white/80 font-medium mt-1 truncate">
              {schoolName === 'SIMAS' ? 'Sistem Manajemen Surat Sekolah' : schoolName}
            </p>
          </div>
        </div>

        {/* Center Copy */}
        <div className="my-10 lg:my-0 max-w-lg">
          <span className="inline-flex items-center px-3.5 py-1 rounded-full bg-ink-soft text-lime text-xs font-semibold mb-4">
            Tata Persuratan Sekolah Digital
          </span>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white leading-tight">
            Administrasi Surat
            <br />
            Lebih Tertib dan Cepat
          </h2>
          <p className="text-sm text-white/80 leading-relaxed mt-4">
            Kelola surat masuk, pengajuan surat keluar, disposisi pimpinan, persetujuan kepala sekolah, dan arsip digital sekolah dalam satu ruang kerja.
          </p>
        </div>

        {/* School Illustration in Lime & Lilac */}
        <div className="mt-4 flex justify-center">
          <div className="w-full max-w-md bg-ink-soft rounded-[1.5rem] p-6">
            <svg
              viewBox="0 0 360 164"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              className="w-full h-auto"
              aria-hidden="true"
            >
              {/* Ground */}
              <rect x="20" y="146" width="320" height="6" rx="3" fill="#e4dafb" fillOpacity="0.35" />
              <rect x="50" y="141" width="260" height="5" rx="2.5" fill="#d4f25c" fillOpacity="0.5" />

              {/* Main Building Wings */}
              <rect
                x="70"
                y="70"
                width="220"
                height="71"
                rx="8"
                fill="#e4dafb"
                fillOpacity="0.14"
                stroke="#e4dafb"
                strokeWidth="2.5"
              />
              {/* Center Pediment & Hall */}
              <polygon
                points="180,18 118,55 242,55"
                fill="#d4f25c"
                fillOpacity="0.22"
                stroke="#d4f25c"
                strokeWidth="2.5"
                strokeLinejoin="round"
              />
              <rect
                x="135"
                y="55"
                width="90"
                height="86"
                rx="4"
                fill="#1f1f33"
                stroke="#d4f25c"
                strokeWidth="2.2"
              />

              {/* School Clock */}
              <circle cx="180" cy="40" r="7.5" fill="#d4f25c" fillOpacity="0.25" stroke="#d4f25c" strokeWidth="1.8" />
              <line x1="180" y1="40" x2="180" y2="35.5" stroke="#d4f25c" strokeWidth="1.8" strokeLinecap="round" />
              <line x1="180" y1="40" x2="183.5" y2="40" stroke="#d4f25c" strokeWidth="1.8" strokeLinecap="round" />

              {/* Columns & Door */}
              <rect x="145" y="74" width="9" height="67" rx="3" fill="#e4dafb" fillOpacity="0.7" />
              <rect x="163" y="74" width="9" height="67" rx="3" fill="#e4dafb" fillOpacity="0.7" />
              <rect x="188" y="74" width="9" height="67" rx="3" fill="#e4dafb" fillOpacity="0.7" />
              <rect x="206" y="74" width="9" height="67" rx="3" fill="#e4dafb" fillOpacity="0.7" />
              <path d="M169 141 V114 Q180 107 191 114 V141 Z" fill="#d4f25c" />

              {/* Left Wing Windows */}
              <rect x="85" y="84" width="18" height="22" rx="4" fill="#d4f25c" fillOpacity="0.3" stroke="#e4dafb" strokeWidth="1.6" />
              <rect x="109" y="84" width="18" height="22" rx="4" fill="#d4f25c" fillOpacity="0.3" stroke="#e4dafb" strokeWidth="1.6" />
              <rect x="85" y="114" width="18" height="19" rx="4" fill="#e4dafb" fillOpacity="0.25" stroke="#e4dafb" strokeWidth="1.6" />
              <rect x="109" y="114" width="18" height="19" rx="4" fill="#e4dafb" fillOpacity="0.25" stroke="#e4dafb" strokeWidth="1.6" />

              {/* Right Wing Windows */}
              <rect x="233" y="84" width="18" height="22" rx="4" fill="#d4f25c" fillOpacity="0.3" stroke="#e4dafb" strokeWidth="1.6" />
              <rect x="257" y="84" width="18" height="22" rx="4" fill="#d4f25c" fillOpacity="0.3" stroke="#e4dafb" strokeWidth="1.6" />
              <rect x="233" y="114" width="18" height="19" rx="4" fill="#e4dafb" fillOpacity="0.25" stroke="#e4dafb" strokeWidth="1.6" />
              <rect x="257" y="114" width="18" height="19" rx="4" fill="#e4dafb" fillOpacity="0.25" stroke="#e4dafb" strokeWidth="1.6" />

              {/* Roof Eaves */}
              <line x1="64" y1="70" x2="296" y2="70" stroke="#d4f25c" strokeWidth="3" strokeLinecap="round" />

              {/* Trees */}
              <circle cx="44" cy="118" r="14" fill="#d4f25c" fillOpacity="0.8" />
              <rect x="42" y="130" width="4" height="16" rx="2" fill="#e4dafb" fillOpacity="0.7" />
              <circle cx="316" cy="118" r="14" fill="#e4dafb" fillOpacity="0.8" />
              <rect x="314" y="130" width="4" height="16" rx="2" fill="#d4f25c" fillOpacity="0.7" />
            </svg>
          </div>
        </div>
      </div>

      {/* Right Column: Cream Canvas + Borderless White Auth Card */}
      <div className="lg:w-1/2 flex items-center justify-center p-6 sm:p-10 lg:p-14 bg-canvas">
        <div className="w-full max-w-lg bg-white rounded-[1.5rem] p-7 sm:p-10 space-y-6">
          <div>
            <h2 className="text-2xl font-bold text-ink">Selamat Datang</h2>
            <p className="text-sm text-ink/75 mt-1.5">
              Masuk dengan akun resmi sekolah untuk mengakses sistem persuratan.
            </p>
          </div>

          {sessionNotice && (
            <div
              role="alert"
              className="p-3.5 rounded-[1rem] bg-peach text-peach-deep text-xs font-semibold flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{sessionNotice}</span>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="p-3.5 rounded-[1rem] bg-peach text-peach-deep text-xs font-semibold flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="login-username"
                className="block text-sm font-semibold text-ink mb-1.5"
              >
                Username atau Email
              </label>
              <input
                id="login-username"
                type="text"
                autoComplete="username"
                required
                value={username}
                onChange={e => setUsername(e.target.value)}
                placeholder="Masukkan username atau email sekolah"
                className="w-full px-5 py-3 text-sm rounded-full bg-canvas text-ink border border-transparent focus:border-lilac-deep focus:bg-white focus:outline-none transition-colors placeholder:text-ink/55"
              />
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-sm font-semibold text-ink mb-1.5"
              >
                Kata Sandi
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="Masukkan kata sandi"
                  className="w-full px-5 pr-12 py-3 text-sm rounded-full bg-canvas text-ink border border-transparent focus:border-lilac-deep focus:bg-white focus:outline-none transition-colors placeholder:text-ink/55"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink/70 hover:text-ink w-8 h-8 rounded-full flex items-center justify-center hover:bg-white transition-colors cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 text-xs pt-1 flex-wrap">
              <label className="flex items-center gap-2 cursor-pointer select-none text-ink font-medium">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={e => setRememberMe(e.target.checked)}
                  className="w-4 h-4 rounded accent-ink cursor-pointer"
                />
                <span>Pertahankan sesi di perangkat ini</span>
              </label>

              <button
                type="button"
                onClick={() => setShowForgotHelp(v => !v)}
                className="text-lilac-deep font-semibold hover:underline cursor-pointer"
              >
                Lupa password?
              </button>
            </div>

            {showForgotHelp && (
              <div className="p-3.5 rounded-[1rem] bg-lilac/40 text-ink text-xs leading-relaxed flex items-start gap-2.5">
                <Info className="w-4 h-4 text-lilac-deep shrink-0 mt-0.5" />
                <span>
                  Untuk keamanan data surat sekolah, pengaturan ulang kata sandi dilakukan oleh{' '}
                  <strong>Administrator Tata Usaha</strong>. Silakan hubungi admin TU sekolah Anda untuk mendapatkan kata sandi sementara.
                </span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 px-6 rounded-full bg-ink hover:bg-ink-soft text-white font-semibold text-sm transition-colors disabled:opacity-60 cursor-pointer"
            >
              {loading ? 'Memverifikasi Akun...' : 'Masuk'}
            </button>
          </form>

          {/* Development-Only Quick Fill Panel */}
          {import.meta.env.DEV && (
            <div className="pt-5 border-t border-ink/10">
              <span className="text-xs font-semibold text-ink/75 block mb-2.5 text-center">
                Mode Pengembangan — Isi Cepat Akun Uji Coba
              </span>
              <div className="grid grid-cols-3 gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => handleQuickFill('admin')}
                  className="py-2 px-3 rounded-full bg-canvas hover:bg-lime-soft text-ink font-semibold text-center transition-colors cursor-pointer"
                >
                  Admin TU
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickFill('principal')}
                  className="py-2 px-3 rounded-full bg-canvas hover:bg-lime-soft text-ink font-semibold text-center transition-colors cursor-pointer"
                >
                  Kepala Sekolah
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickFill('staff')}
                  className="py-2 px-3 rounded-full bg-canvas hover:bg-lime-soft text-ink font-semibold text-center transition-colors cursor-pointer"
                >
                  Guru / Staf
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
