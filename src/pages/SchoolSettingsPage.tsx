import React, { useState, useEffect } from 'react';
import { useToast } from '../context/ToastContext';
import { api } from '../services/api';
import { SchoolSettings } from '../types';
import { PageSkeleton } from '../components/common/SkeletonLoaders';
import { Settings, Save, School, FileCheck, CheckCircle2 } from 'lucide-react';

export const SchoolSettingsPage: React.FC = () => {
  const [settings, setSettings] = useState<SchoolSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);

  const { success, error } = useToast();

  useEffect(() => {
    async function load() {
      try {
        setLoading(true);
        const data = await api.getSchoolSettings();
        setSettings(data);
      } catch (e: any) {
        console.error(e);
        error(e.message || 'Gagal memuat pengaturan sekolah', 'Kesalahan Sistem');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    try {
      setSubmitting(true);
      const updated = await api.updateSchoolSettings(settings);
      setSettings(updated);
      setSavedSuccess(true);
      success('Pengaturan identitas sekolah dan pola penomoran surat berhasil diperbarui.', 'Tersimpan');
      setTimeout(() => setSavedSuccess(false), 3000);
    } catch (err: any) {
      error(`Gagal menyimpan pengaturan: ${err.message}`, 'Gagal Simpan');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading || !settings) {
    return (
      <div className="p-6 sm:p-8 max-w-5xl mx-auto">
        <PageSkeleton />
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-text flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-full bg-sky text-sky-deep flex items-center justify-center shrink-0">
              <Settings className="w-4 h-4" />
            </span>
            <span>Pengaturan Identitas & Format Naskah Sekolah</span>
          </h2>
          <p className="text-xs sm:text-sm text-muted mt-1">
            Konfigurasi nama instansi, susunan kop surat dinas, pejabat penandatangan, dan pola penomoran surat.
          </p>
        </div>

        {savedSuccess && (
          <div className="flex items-center gap-1.5 px-4 py-2 rounded-full bg-lime-soft text-lime-deep text-xs font-semibold shrink-0">
            <CheckCircle2 className="w-4 h-4" />
            <span>Pengaturan Berhasil Disimpan</span>
          </div>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Card 1: Identitas Sekolah */}
        <div className="bg-surface border border-border rounded-[1.5rem] p-4 sm:p-6 space-y-4 text-xs">
          <h3 className="text-sm font-bold text-text flex items-center gap-2.5 border-b border-border pb-3">
            <span className="w-7 h-7 rounded-full bg-sky text-sky-deep flex items-center justify-center shrink-0">
              <School className="w-4 h-4" />
            </span>
            <span>Profil & Identitas Resmi Sekolah</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-text font-semibold mb-1.5">Pemerintah Daerah / Instansi Pembina *</label>
              <input
                type="text"
                required
                value={settings.governing_body || 'PEMERINTAH PROVINSI DAERAH KHUSUS IBUKOTA JAKARTA'}
                onChange={e => setSettings({ ...settings, governing_body: e.target.value })}
                className="w-full px-4 py-2.5 rounded-full bg-surface-raised text-text border border-border focus:bg-surface focus:outline-none focus:border-lilac-deep font-medium transition-colors"
              />
            </div>
            <div>
              <label className="block text-text font-semibold mb-1.5">Dinas Pembina *</label>
              <input
                type="text"
                required
                value={settings.department || 'DINAS PENDIDIKAN'}
                onChange={e => setSettings({ ...settings, department: e.target.value })}
                className="w-full px-4 py-2.5 rounded-full bg-surface-raised text-text border border-border focus:bg-surface focus:outline-none focus:border-lilac-deep font-medium transition-colors"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-text font-semibold mb-1.5">Nama Satuan Pendidikan *</label>
              <input
                type="text"
                required
                value={settings.school_name}
                onChange={e => setSettings({ ...settings, school_name: e.target.value })}
                className="w-full px-4 py-2.5 rounded-full bg-surface-raised text-text border border-border focus:bg-surface focus:outline-none focus:border-lilac-deep font-bold transition-colors"
              />
            </div>
            <div>
              <label className="block text-text font-semibold mb-1.5">NPSN (Nomor Pokok Sekolah Nasional) *</label>
              <input
                type="text"
                required
                value={settings.npsn}
                onChange={e => setSettings({ ...settings, npsn: e.target.value })}
                className="w-full px-4 py-2.5 rounded-full bg-surface-raised text-text border border-border focus:bg-surface focus:outline-none focus:border-lilac-deep font-mono transition-colors"
              />
            </div>
          </div>

          <div>
            <label className="block text-text font-semibold mb-1.5">Alamat Lengkap Jalan</label>
            <input
              type="text"
              value={settings.address}
              onChange={e => setSettings({ ...settings, address: e.target.value })}
              className="w-full px-4 py-2.5 rounded-full bg-surface-raised text-text border border-border focus:bg-surface focus:outline-none focus:border-lilac-deep transition-colors"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-text font-semibold mb-1.5">Kelurahan / Desa</label>
              <input
                type="text"
                value={settings.village}
                onChange={e => setSettings({ ...settings, village: e.target.value })}
                className="w-full px-4 py-2.5 rounded-full bg-surface-raised text-text border border-border focus:bg-surface focus:outline-none focus:border-lilac-deep transition-colors"
              />
            </div>
            <div>
              <label className="block text-text font-semibold mb-1.5">Kota / Kabupaten</label>
              <input
                type="text"
                value={settings.city}
                onChange={e => setSettings({ ...settings, city: e.target.value })}
                className="w-full px-4 py-2.5 rounded-full bg-surface-raised text-text border border-border focus:bg-surface focus:outline-none focus:border-lilac-deep transition-colors"
              />
            </div>
            <div>
              <label className="block text-text font-semibold mb-1.5">Kode Pos</label>
              <input
                type="text"
                value={settings.postal_code}
                onChange={e => setSettings({ ...settings, postal_code: e.target.value })}
                className="w-full px-4 py-2.5 rounded-full bg-surface-raised text-text border border-border focus:bg-surface focus:outline-none focus:border-lilac-deep font-mono transition-colors"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-text font-semibold mb-1.5">Nomor Telepon</label>
              <input
                type="text"
                value={settings.phone}
                onChange={e => setSettings({ ...settings, phone: e.target.value })}
                className="w-full px-4 py-2.5 rounded-full bg-surface-raised text-text border border-border focus:bg-surface focus:outline-none focus:border-lilac-deep transition-colors"
              />
            </div>
            <div>
              <label className="block text-text font-semibold mb-1.5">Email Resmi</label>
              <input
                type="email"
                value={settings.email}
                onChange={e => setSettings({ ...settings, email: e.target.value })}
                className="w-full px-4 py-2.5 rounded-full bg-surface-raised text-text border border-border focus:bg-surface focus:outline-none focus:border-lilac-deep transition-colors"
              />
            </div>
            <div>
              <label className="block text-text font-semibold mb-1.5">Website Sekolah</label>
              <input
                type="text"
                value={settings.website}
                onChange={e => setSettings({ ...settings, website: e.target.value })}
                className="w-full px-4 py-2.5 rounded-full bg-surface-raised text-text border border-border focus:bg-surface focus:outline-none focus:border-lilac-deep transition-colors"
              />
            </div>
          </div>
        </div>

        {/* Card 2: Pejabat Penandatangan & Kop Surat */}
        <div className="bg-surface border border-border rounded-[1.5rem] p-4 sm:p-6 space-y-4 text-xs">
          <h3 className="text-sm font-bold text-text flex items-center gap-2.5 border-b border-border pb-3">
            <span className="w-7 h-7 rounded-full bg-lilac text-lilac-deep flex items-center justify-center shrink-0">
              <FileCheck className="w-4 h-4" />
            </span>
            <span>Pejabat Penandatangan & Konfigurasi Kop Surat</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-text font-semibold mb-1.5">Nama Kepala Sekolah *</label>
              <input
                type="text"
                required
                value={settings.principal_name}
                onChange={e => setSettings({ ...settings, principal_name: e.target.value })}
                className="w-full px-4 py-2.5 rounded-full bg-surface-raised text-text border border-border focus:bg-surface focus:outline-none focus:border-lilac-deep font-semibold transition-colors"
              />
            </div>
            <div>
              <label className="block text-text font-semibold mb-1.5">NIP Kepala Sekolah *</label>
              <input
                type="text"
                required
                value={settings.principal_nip}
                onChange={e => setSettings({ ...settings, principal_nip: e.target.value })}
                className="w-full px-4 py-2.5 rounded-full bg-surface-raised text-text border border-border focus:bg-surface focus:outline-none focus:border-lilac-deep font-mono transition-colors"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-text font-semibold mb-1.5">
                Format Penomoran Surat Keluar Kedinasan
              </label>
              <input
                type="text"
                value={settings.number_format_outgoing}
                onChange={e => setSettings({ ...settings, number_format_outgoing: e.target.value })}
                className="w-full px-4 py-2.5 rounded-full bg-surface-raised text-text border border-border focus:bg-surface focus:outline-none focus:border-lilac-deep font-mono transition-colors"
              />
              <span className="text-xs text-muted mt-1.5 block">
                Variabel: {'{seq}'} = nomor urut, {'{dept}'} = unit, {'{month_rom}'} = bulan romawi, {'{year}'} = tahun
              </span>
            </div>

            <div>
              <label className="block text-text font-semibold mb-1.5">
                Masa Retensi Baku Arsip Digital (Tahun)
              </label>
              <input
                type="number"
                min={1}
                max={25}
                value={settings.retention_period_years}
                onChange={e => setSettings({ ...settings, retention_period_years: Number(e.target.value) })}
                className="w-full px-4 py-2.5 rounded-full bg-surface-raised text-text border border-border focus:bg-surface focus:outline-none focus:border-lilac-deep transition-colors"
              />
            </div>
          </div>
        </div>

        {/* Card 3: Lambang Daerah & Pratinjau KOP Resmi */}
        <div className="bg-surface border border-border rounded-[1.5rem] p-4 sm:p-6 space-y-4 text-xs">
          <h3 className="text-sm font-bold text-text flex items-center gap-2.5 border-b border-border pb-3">
            <span className="w-7 h-7 rounded-full bg-lime-soft text-lime-deep flex items-center justify-center shrink-0">
              <School className="w-4 h-4" />
            </span>
            <span>Lambang Daerah & Pratinjau Format KOP Surat</span>
          </h3>

          <div className="flex flex-col sm:flex-row items-center gap-6 p-4 bg-surface-raised border border-border rounded-[1.25rem]">
            <div className="w-24 h-28 bg-[#ffffff] border border-border rounded-[1rem] p-2 flex items-center justify-center shrink-0">
              <img
                src={settings.logo_url || '/assets/images/logo_jayaRaya.png'}
                alt="Logo Jaya Raya"
                className="w-full h-full object-contain"
                onError={(e: any) => {
                  e.target.src = '/assets/images/logo_jayaRaya.png';
                }}
              />
            </div>
            <div className="space-y-2 flex-1 text-center sm:text-left">
              <span className="font-bold text-text block text-sm">
                Logo Resmi: JAYA RAYA (Provinsi DKI Jakarta)
              </span>
              <p className="text-muted text-xs leading-relaxed">
                Lambang resmi ini otomatis disematkan pada setiap lembar Kop Surat dinas, berkas PDF naskah keluar, dan lembar disposisi kepala sekolah.
              </p>
              <span className="inline-block px-3 py-1 rounded-full text-xs font-semibold bg-lime-soft text-lime-deep">
                Aktif & Terintegrasi pada Sistem SIMAS
              </span>
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="px-6 py-2.5 rounded-full bg-btn-primary hover:bg-btn-primary-hover text-btn-primary-text font-semibold text-xs flex items-center gap-2 cursor-pointer disabled:opacity-50 transition-colors"
          >
            <Save className="w-4 h-4" />
            <span>{submitting ? 'Menyimpan...' : 'Simpan Perubahan Pengaturan'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
