import React, { useState, useEffect } from 'react';
import { useToast } from '../context/ToastContext';
import { api } from '../services/api';
import { User, Role } from '../types';
import { TableSkeleton, CardListSkeleton } from '../components/common/SkeletonLoaders';
import { EmptyState } from '../components/common/EmptyState';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { Users, Plus, Shield, Building2, UserCheck, CheckCircle2, XCircle, X } from 'lucide-react';

export const UsersPage: React.FC = () => {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [toggleTarget, setToggleTarget] = useState<User | null>(null);
  const [toggling, setToggling] = useState(false);
  const [formData, setFormData] = useState({
    username: '',
    email: '',
    full_name: '',
    nip: '',
    role: 'staff' as Role,
    department: '',
    phone: '',
    password: ''
  });

  const { success, warning, error } = useToast();

  const loadUsers = async () => {
    try {
      setLoading(true);
      const data = await api.getUsers();
      setUsers(data);
    } catch (e: any) {
      console.error(e);
      error(e.message || 'Gagal memuat daftar pengguna', 'Kesalahan Sistem');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const handleConfirmToggleStatus = async () => {
    if (!toggleTarget) return;
    try {
      setToggling(true);
      await api.toggleUserStatus(toggleTarget.id);
      setUsers(prev =>
        prev.map(u => (u.id === toggleTarget.id ? { ...u, is_active: !u.is_active } : u))
      );
      success(
        `Akun ${toggleTarget.full_name} berhasil ${toggleTarget.is_active ? 'dinonaktifkan' : 'diaktifkan kembali'}.`,
        'Status Diperbarui'
      );
      setToggleTarget(null);
    } catch (err: any) {
      error(err.message, 'Gagal Mengubah Status');
    } finally {
      setToggling(false);
    }
  };

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.username || !formData.email || !formData.full_name) {
      warning('Mohon lengkapi username, email, dan nama lengkap.', 'Form Belum Lengkap');
      return;
    }
    if (formData.password && formData.password.length < 6) {
      warning('Kata sandi awal minimal 6 karakter.', 'Kata Sandi Terlalu Pendek');
      return;
    }

    try {
      setSubmitting(true);
      const payload: Partial<User> & { password?: string } = {
        username: formData.username.trim(),
        email: formData.email.trim(),
        full_name: formData.full_name.trim(),
        nip: formData.nip.trim(),
        role: formData.role,
        department: formData.department.trim(),
        phone: formData.phone.trim()
      };
      if (formData.password.trim()) {
        payload.password = formData.password.trim();
      }
      await api.createUser(payload);
      setShowAddModal(false);
      setFormData({
        username: '',
        email: '',
        full_name: '',
        nip: '',
        role: 'staff',
        department: '',
        phone: '',
        password: ''
      });
      success('Pengguna baru berhasil ditambahkan ke sistem.', 'Pengguna Dibuat');
      loadUsers();
    } catch (err: any) {
      error(`Gagal menambah pengguna: ${err.message}`, 'Gagal Tambah');
    } finally {
      setSubmitting(false);
    }
  };

  const renderRoleBadge = (role: Role) => {
    if (role === 'admin') {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-sky text-sky-deep">
          <Shield className="w-3.5 h-3.5" /> Admin / TU
        </span>
      );
    }
    if (role === 'principal') {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-peach text-peach-deep">
          <Building2 className="w-3.5 h-3.5" /> Kepala Sekolah
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-surface-raised border border-border text-text">
        <UserCheck className="w-3.5 h-3.5" /> Guru / Staf
      </span>
    );
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-text flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-full bg-lilac text-lilac-deep flex items-center justify-center shrink-0">
              <Users className="w-4 h-4" />
            </span>
            <span>Manajemen Akun & Hak Akses Pengguna</span>
          </h2>
          <p className="text-xs sm:text-sm text-muted mt-1">
            Pengelolaan kredensial, kontrol akses berbasis peran (RBAC), dan penugasan staf sekolah.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          className="px-4 py-2.5 rounded-full bg-btn-primary hover:bg-btn-primary-hover text-btn-primary-text text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Tambah Pengguna Baru</span>
        </button>
      </div>

      {loading ? (
        <>
          <div className="md:hidden">
            <CardListSkeleton count={4} />
          </div>
          <div className="hidden md:block">
            <TableSkeleton rows={5} cols={7} />
          </div>
        </>
      ) : users.length === 0 ? (
        <EmptyState
          icon={Users}
          title="Belum ada data pengguna"
          description="Tambahkan akun staf, tata usaha, atau kepala sekolah agar dapat mengakses SIMAS."
          actionLabel="Tambah Pengguna Baru"
          onAction={() => setShowAddModal(true)}
        />
      ) : (
        <div className="bg-surface border border-border rounded-[1.5rem] overflow-hidden">
          {/* Mobile Cards */}
          <div className="md:hidden divide-y divide-border">
            {users.map(u => (
              <div key={u.id} className="p-4 space-y-3 hover:bg-surface-raised/50 transition-colors">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-bold text-sm text-text">{u.full_name}</div>
                    <div className="text-xs font-mono text-muted mt-0.5">
                      {u.username} · NIP: {u.nip || '-'}
                    </div>
                  </div>
                  {u.is_active ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-lime-soft text-lime-deep font-semibold text-xs shrink-0">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Aktif
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-peach text-peach-deep font-semibold text-xs shrink-0">
                      <XCircle className="w-3.5 h-3.5" /> Nonaktif
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  {renderRoleBadge(u.role)}
                  <button
                    type="button"
                    onClick={() => setToggleTarget(u)}
                    className="px-3.5 py-1.5 text-xs font-semibold rounded-full bg-surface-raised border border-border text-text hover:bg-btn-primary hover:text-btn-primary-text transition-colors cursor-pointer"
                  >
                    {u.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-surface-raised text-muted font-semibold border-b border-border">
                  <th className="py-3.5 px-4 w-12 text-center">No</th>
                  <th className="py-3.5 px-4">Nama Lengkap & NIP</th>
                  <th className="py-3.5 px-4">Username & Email</th>
                  <th className="py-3.5 px-4">Peran (Role)</th>
                  <th className="py-3.5 px-4">Unit Kerja / Jabatan</th>
                  <th className="py-3.5 px-4">Status Akun</th>
                  <th className="py-3.5 px-4 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {users.map((u, i) => (
                  <tr key={u.id} className="hover:bg-surface-raised/60 transition-colors">
                    <td className="py-3.5 px-4 text-center tabular-nums text-muted font-mono">
                      {i + 1}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-text">{u.full_name}</div>
                      <div className="text-xs text-muted font-mono">
                        NIP: {u.nip || '-'}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-mono text-text font-medium">{u.username}</div>
                      <div className="text-xs text-muted">{u.email}</div>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">{renderRoleBadge(u.role)}</td>
                    <td className="py-3.5 px-4 text-muted">{u.department || '-'}</td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {u.is_active ? (
                        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-lime-soft text-lime-deep font-semibold text-xs">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Aktif
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-peach text-peach-deep font-semibold text-xs">
                          <XCircle className="w-3.5 h-3.5" /> Nonaktif
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-center whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setToggleTarget(u)}
                        className="px-3.5 py-1.5 text-xs font-semibold rounded-full bg-surface-raised border border-border text-text hover:bg-btn-primary hover:text-btn-primary-text transition-colors cursor-pointer"
                      >
                        {u.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Confirm Status Toggle */}
      <ConfirmDialog
        isOpen={!!toggleTarget}
        title={toggleTarget?.is_active ? 'Nonaktifkan Akun Pengguna?' : 'Aktifkan Kembali Akun Pengguna?'}
        description={
          toggleTarget?.is_active
            ? `Pengguna ${toggleTarget.full_name} (${toggleTarget.username}) tidak akan dapat masuk ke SIMAS selama statusnya nonaktif.`
            : `Pengguna ${toggleTarget?.full_name} (${toggleTarget?.username}) akan diizinkan kembali masuk ke SIMAS.`
        }
        warningText={
          toggleTarget?.is_active
            ? 'Riwayat surat, disposisi, dan log audit milik pengguna ini tetap terjaga.'
            : undefined
        }
        confirmLabel={toggleTarget?.is_active ? 'Ya, Nonaktifkan' : 'Ya, Aktifkan'}
        variant="warning"
        loading={toggling}
        onConfirm={handleConfirmToggleStatus}
        onCancel={() => !toggling && setToggleTarget(null)}
      />

      {/* Modal: Tambah Pengguna */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-backdrop backdrop-blur-[2px] flex items-start sm:items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-surface border border-border rounded-[1.5rem] max-w-lg w-full overflow-hidden my-auto max-h-[92dvh] flex flex-col">
            <div className="h-14 px-4 sm:px-6 bg-surface-raised border-b border-border flex items-center justify-between shrink-0">
              <h3 className="text-sm font-bold text-text">Tambah Akun Pengguna Baru</h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                aria-label="Tutup modal tambah pengguna"
                className="p-1.5 text-muted hover:text-text rounded-full hover:bg-surface cursor-pointer transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddSubmit} className="p-4 sm:p-6 space-y-4 text-xs overflow-y-auto flex-1">
              <div>
                <label className="block text-text font-semibold mb-1.5">Nama Lengkap *</label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Dra. Hj. Ratna Sari, M.Pd."
                  value={formData.full_name}
                  onChange={e => setFormData({ ...formData, full_name: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-full bg-surface-raised text-text placeholder:text-muted/70 border border-border focus:bg-surface focus:outline-none focus:border-lilac-deep transition-colors"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-text font-semibold mb-1.5">Username *</label>
                  <input
                    type="text"
                    required
                    placeholder="ratna_sari"
                    value={formData.username}
                    onChange={e => setFormData({ ...formData, username: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-full bg-surface-raised text-text placeholder:text-muted/70 border border-border focus:bg-surface focus:outline-none focus:border-lilac-deep font-mono transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-text font-semibold mb-1.5">NIP (Opsional)</label>
                  <input
                    type="text"
                    placeholder="19780102 200501 2 004"
                    value={formData.nip}
                    onChange={e => setFormData({ ...formData, nip: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-full bg-surface-raised text-text placeholder:text-muted/70 border border-border focus:bg-surface focus:outline-none focus:border-lilac-deep font-mono transition-colors"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-text font-semibold mb-1.5">Email Sekolah *</label>
                  <input
                    type="email"
                    required
                    placeholder="ratna@sekolah.sch.id"
                    value={formData.email}
                    onChange={e => setFormData({ ...formData, email: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-full bg-surface-raised text-text placeholder:text-muted/70 border border-border focus:bg-surface focus:outline-none focus:border-lilac-deep transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-text font-semibold mb-1.5">Peran (Role) *</label>
                  <select
                    value={formData.role}
                    onChange={e => setFormData({ ...formData, role: e.target.value as Role })}
                    className="w-full px-4 py-2.5 rounded-full bg-surface-raised text-text border border-border focus:bg-surface focus:outline-none focus:border-lilac-deep transition-colors"
                  >
                    <option value="staff">Guru / Staf Pengajar</option>
                    <option value="principal">Kepala Sekolah</option>
                    <option value="admin">Admin / Tata Usaha</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-text font-semibold mb-1.5">Jabatan / Unit Kerja</label>
                  <input
                    type="text"
                    placeholder="Contoh: Guru Matematika"
                    value={formData.department}
                    onChange={e => setFormData({ ...formData, department: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-full bg-surface-raised text-text placeholder:text-muted/70 border border-border focus:bg-surface focus:outline-none focus:border-lilac-deep transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-text font-semibold mb-1.5">Kata Sandi Awal (Opsional)</label>
                  <input
                    type="password"
                    minLength={6}
                    placeholder="Minimal 6 karakter"
                    value={formData.password}
                    onChange={e => setFormData({ ...formData, password: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-full bg-surface-raised text-text placeholder:text-muted/70 border border-border focus:bg-surface focus:outline-none focus:border-lilac-deep transition-colors"
                  />
                  <span className="text-xs text-muted mt-1.5 block">
                    Kosongkan untuk membuat kata sandi acak otomatis di server.
                  </span>
                </div>
              </div>

              <div className="pt-3 border-t border-border flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  disabled={submitting}
                  className="px-4 py-2.5 rounded-full bg-surface-raised border border-border text-text font-semibold hover:bg-panel cursor-pointer disabled:opacity-50 transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 rounded-full bg-btn-primary hover:bg-btn-primary-hover text-btn-primary-text font-semibold cursor-pointer disabled:opacity-50 transition-colors"
                >
                  {submitting ? 'Menyimpan...' : 'Simpan Pengguna'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
