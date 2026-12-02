import React from 'react';

export const StatCardSkeleton: React.FC<{ count?: number }> = ({ count = 4 }) => (
  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" aria-hidden="true">
    {Array.from({ length: count }).map((_, idx) => (
      <div
        key={idx}
        className="bg-surface border border-border rounded-[1.5rem] p-5 animate-pulse space-y-3"
      >
        <div className="flex items-center justify-between">
          <div className="w-10 h-10 rounded-full bg-surface-raised" />
          <div className="w-16 h-4 rounded-full bg-surface-raised" />
        </div>
        <div className="w-28 h-4 rounded-full bg-surface-raised" />
        <div className="w-16 h-7 rounded-xl bg-surface-raised" />
        <div className="w-36 h-3 rounded-full bg-surface-raised" />
      </div>
    ))}
  </div>
);

export const TableSkeleton: React.FC<{ rows?: number; cols?: number }> = ({
  rows = 5,
  cols = 5
}) => (
  <div
    className="bg-surface border border-border rounded-[1.5rem] overflow-hidden animate-pulse"
    aria-label="Memuat data tabel"
  >
    <div className="px-6 py-4 bg-surface-raised border-b border-border flex items-center gap-4">
      {Array.from({ length: cols }).map((_, idx) => (
        <div key={idx} className="h-3.5 bg-panel rounded-full flex-1 max-w-[140px]" />
      ))}
    </div>
    <div className="divide-y divide-border">
      {Array.from({ length: rows }).map((_, rIdx) => (
        <div key={rIdx} className="px-6 py-4 flex items-center gap-4">
          {Array.from({ length: cols }).map((_, cIdx) => (
            <div
              key={cIdx}
              className={`h-4 rounded-full bg-surface-raised ${
                cIdx === 0 ? 'w-24 shrink-0' : 'flex-1'
              }`}
            />
          ))}
        </div>
      ))}
    </div>
  </div>
);

export const CardListSkeleton: React.FC<{ count?: number }> = ({ count = 4 }) => (
  <div className="space-y-3 animate-pulse" aria-label="Memuat daftar data">
    {Array.from({ length: count }).map((_, idx) => (
      <div
        key={idx}
        className="bg-surface border border-border rounded-[1.5rem] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div className="space-y-2.5 flex-1">
          <div className="flex items-center gap-2">
            <div className="w-24 h-4 rounded-full bg-surface-raised" />
            <div className="w-20 h-4 rounded-full bg-surface-raised" />
          </div>
          <div className="w-3/4 h-5 rounded-full bg-surface-raised" />
          <div className="w-1/2 h-3.5 rounded-full bg-surface-raised" />
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <div className="w-24 h-9 rounded-full bg-surface-raised" />
          <div className="w-24 h-9 rounded-full bg-surface-raised" />
        </div>
      </div>
    ))}
  </div>
);

export const PageSkeleton: React.FC = () => (
  <div className="space-y-6 animate-pulse" aria-label="Memuat halaman">
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="space-y-2 w-full sm:w-auto">
        <div className="w-48 max-w-full h-7 rounded-full bg-surface" />
        <div className="w-full sm:w-80 max-w-xs h-4 rounded-full bg-surface-raised" />
      </div>
      <div className="w-40 h-10 rounded-full bg-surface" />
    </div>
    <StatCardSkeleton count={4} />
    <TableSkeleton rows={5} cols={5} />
  </div>
);
