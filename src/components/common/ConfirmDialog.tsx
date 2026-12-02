import React, { useEffect } from 'react';
import { AlertTriangle, ShieldAlert, CheckCircle2, X, Loader2 } from 'lucide-react';

interface ConfirmDialogProps {
  isOpen: boolean;
  title: string;
  description: string;
  warningText?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'warning' | 'primary';
  loading?: boolean;
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  isOpen,
  title,
  description,
  warningText,
  confirmLabel = 'Ya, Lanjutkan',
  cancelLabel = 'Batal',
  variant = 'danger',
  loading = false,
  onConfirm,
  onCancel
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loading) {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, loading, onCancel]);

  if (!isOpen) return null;

  const iconBg =
    variant === 'danger' || variant === 'warning'
      ? 'bg-peach text-peach-deep'
      : 'bg-lime-soft text-lime-deep';

  const btnStyle =
    variant === 'danger' || variant === 'warning'
      ? 'bg-[#b4531f] hover:bg-[#994318] text-white'
      : 'bg-btn-primary hover:bg-btn-primary-hover text-btn-primary-text';

  const Icon =
    variant === 'danger' ? ShieldAlert : variant === 'warning' ? AlertTriangle : CheckCircle2;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-start sm:items-center justify-center p-3 sm:p-4 bg-backdrop backdrop-blur-[2px] overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      aria-describedby="confirm-dialog-desc"
      onClick={() => {
        if (!loading) onCancel();
      }}
    >
      <div
        onClick={e => e.stopPropagation()}
        className="bg-surface border border-border w-full max-w-md rounded-[1.5rem] overflow-y-auto max-h-[92dvh] my-auto p-4 sm:p-6 space-y-5"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 ${iconBg}`}>
              <Icon className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 id="confirm-dialog-title" className="text-base font-bold text-text">
                {title}
              </h3>
              <p id="confirm-dialog-desc" className="text-sm text-muted mt-1.5 leading-relaxed">
                {description}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            aria-label="Tutup dialog konfirmasi"
            className="w-8 h-8 rounded-full flex items-center justify-center text-muted hover:text-text hover:bg-surface-raised disabled:opacity-50 cursor-pointer shrink-0 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {warningText && (
          <div className="px-4 py-3 rounded-[1rem] bg-surface-raised border border-border text-xs text-text font-medium leading-relaxed">
            {warningText}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="px-5 py-2.5 text-xs font-semibold text-text bg-surface-raised border border-border hover:bg-panel rounded-full disabled:opacity-50 cursor-pointer transition-colors"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={`px-5 py-2.5 text-xs font-semibold rounded-full flex items-center gap-2 transition-colors disabled:opacity-60 cursor-pointer ${btnStyle}`}
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{confirmLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
