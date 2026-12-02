import React, { useState, useEffect, useMemo } from 'react';
import { api } from '../services/api';
import { useToast } from '../context/ToastContext';
import { ActivityLogItem } from '../types';
import { formatDateTimeIndo } from '../utils/formatters';
import { useDebounce } from '../hooks/useDebounce';
import { TableSkeleton, CardListSkeleton } from '../components/common/SkeletonLoaders';
import { EmptyState } from '../components/common/EmptyState';
import { History, Search, ShieldCheck, ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';

export const AuditLogPage: React.FC = () => {
  const { error } = useToast();
  const [logs, setLogs] = useState<ActivityLogItem[]>([]);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  useEffect(() => {
    async function load() {
      try {
        setLoading(true);
        const data = await api.getAuditLogs();
        setLogs(data);
      } catch (e: any) {
        console.error(e);
        error(e.message || 'Gagal memuat audit log sistem', 'Kesalahan Sistem');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  useEffect(() => {
    setCurrentPage(1);
  }, [debouncedSearch]);

  const filtered = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    if (!q) return logs;
    return logs.filter(
      l =>
        l.user_name.toLowerCase().includes(q) ||
        l.action.toLowerCase().includes(q) ||
        l.description.toLowerCase().includes(q)
    );
  }, [logs, debouncedSearch]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / itemsPerPage));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const paginated = filtered.slice(
    (safeCurrentPage - 1) * itemsPerPage,
    safeCurrentPage * itemsPerPage
  );

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      <div>
        <h2 className="text-xl sm:text-2xl font-bold text-text flex items-center gap-2.5">
          <span className="w-9 h-9 rounded-full bg-sky text-sky-deep flex items-center justify-center shrink-0">
            <History className="w-4 h-4" />
          </span>
          <span>Audit Trail & Log Aktivitas Sistem</span>
        </h2>
        <p className="text-xs sm:text-sm text-muted mt-1">
          Pencatatan rekam jejak digital seluruh tindakan pengguna untuk akuntabilitas dan audit internal sekolah.
        </p>
      </div>

      <div className="bg-surface border border-border p-4 rounded-[1.5rem] flex flex-wrap items-center gap-3">
        <div className="relative w-full sm:flex-1 sm:min-w-[220px]">
          <Search className="w-4 h-4 text-muted absolute left-4 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Cari aktivitas berdasarkan nama pengguna, aksi, atau keterangan..."
            aria-label="Cari aktivitas audit log"
            className="w-full pl-10 pr-4 py-2.5 text-xs rounded-full bg-surface-raised text-text placeholder:text-muted/70 border border-border focus:bg-surface focus:outline-none focus:border-lilac-deep transition-colors"
          />
        </div>
        {search.trim() !== '' && (
          <button
            type="button"
            onClick={() => setSearch('')}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-surface-raised border border-border text-text hover:bg-panel text-xs font-semibold cursor-pointer transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        )}
      </div>

      {loading ? (
        <>
          <div className="md:hidden">
            <CardListSkeleton count={4} />
          </div>
          <div className="hidden md:block">
            <TableSkeleton rows={6} cols={6} />
          </div>
        </>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={History}
          title={search.trim() ? 'Tidak ada catatan audit yang cocok' : 'Belum ada catatan aktivitas'}
          description={
            search.trim()
              ? 'Ubah kata kunci pencarian untuk melihat rekam jejak aktivitas sistem lainnya.'
              : 'Rekam jejak tindakan pengguna pada SIMAS akan tercatat otomatis di halaman ini.'
          }
          actionLabel={search.trim() ? 'Reset Pencarian' : undefined}
          onAction={search.trim() ? () => setSearch('') : undefined}
        />
      ) : (
        <div className="bg-surface border border-border rounded-[1.5rem] overflow-hidden">
          {/* Mobile Cards */}
          <div className="md:hidden divide-y divide-border">
            {paginated.map((log, i) => (
              <div key={log.id || i} className="p-4 space-y-2 hover:bg-surface-raised/50 transition-colors">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold px-3 py-1 rounded-full bg-surface-raised border border-border text-text">
                    {log.action}
                  </span>
                  <span className="inline-flex items-center gap-1 text-lime-deep text-xs font-semibold bg-lime-soft px-3 py-1 rounded-full">
                    <ShieldCheck className="w-3.5 h-3.5" /> Valid
                  </span>
                </div>
                <p className="text-xs font-bold text-text">{log.user_name}</p>
                <p className="text-xs text-muted leading-relaxed">{log.description}</p>
                <p className="text-xs font-mono text-muted">{formatDateTimeIndo(log.timestamp)}</p>
              </div>
            ))}
          </div>

          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-surface-raised text-muted font-semibold border-b border-border">
                  <th className="py-3.5 px-4 w-12 text-center">No</th>
                  <th className="py-3.5 px-4">Waktu Kejadian (WIB)</th>
                  <th className="py-3.5 px-4">Pelaku Aktivitas</th>
                  <th className="py-3.5 px-4">Jenis Aksi</th>
                  <th className="py-3.5 px-4">Deskripsi Rincian Tindakan</th>
                  <th className="py-3.5 px-4 text-center">Integritas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {paginated.map((log, i) => (
                  <tr key={log.id || i} className="hover:bg-surface-raised/60 transition-colors">
                    <td className="py-3.5 px-4 text-center tabular-nums text-muted font-mono">
                      {(safeCurrentPage - 1) * itemsPerPage + i + 1}
                    </td>
                    <td className="py-3.5 px-4 font-mono whitespace-nowrap text-muted tabular-nums">
                      {formatDateTimeIndo(log.timestamp)}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-text">{log.user_name}</td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className="font-mono text-xs font-semibold px-3 py-1 rounded-full bg-surface-raised border border-border text-text">
                        {log.action}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-muted leading-relaxed">{log.description}</td>
                    <td className="py-3.5 px-4 text-center whitespace-nowrap">
                      <span className="inline-flex items-center gap-1 text-lime-deep text-xs font-semibold bg-lime-soft px-3 py-1 rounded-full">
                        <ShieldCheck className="w-3.5 h-3.5" /> Valid
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="p-4 border-t border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-muted">
            <div>
              Menampilkan{' '}
              <span className="font-semibold text-text">
                {(safeCurrentPage - 1) * itemsPerPage + 1} -{' '}
                {Math.min(safeCurrentPage * itemsPerPage, filtered.length)}
              </span>{' '}
              dari <span className="font-semibold text-text">{filtered.length} catatan audit</span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setCurrentPage(Math.max(1, safeCurrentPage - 1))}
                disabled={safeCurrentPage <= 1}
                aria-label="Halaman audit sebelumnya"
                className="p-2 rounded-full bg-surface-raised border border-border text-text hover:bg-panel disabled:opacity-40 cursor-pointer transition-colors"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="px-3 font-semibold text-text">
                Hal. {safeCurrentPage} / {totalPages}
              </span>
              <button
                type="button"
                onClick={() => setCurrentPage(Math.min(totalPages, safeCurrentPage + 1))}
                disabled={safeCurrentPage >= totalPages}
                aria-label="Halaman audit berikutnya"
                className="p-2 rounded-full bg-surface-raised border border-border text-text hover:bg-panel disabled:opacity-40 cursor-pointer transition-colors"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
