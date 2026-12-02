import React, { useEffect } from 'react';
import { LogOut } from 'lucide-react';

interface LogoutConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  userName?: string;
}

export const LogoutConfirmModal: React.FC<LogoutConfirmModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  userName
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="logout-confirm-title"
      className="fixed inset-0 z-50 bg-backdrop backdrop-blur-[2px] flex items-start sm:items-center justify-center p-3 sm:p-4 overflow-y-auto"
    >
      <div
        onClick={e => e.stopPropagation()}
        className="bg-surface border border-border rounded-[1.5rem] max-w-sm w-full overflow-y-auto max-h-[92dvh] my-auto p-5 sm:p-6 text-center"
      >
        <div className="w-12 h-12 rounded-full bg-peach text-peach-deep flex items-center justify-center mx-auto mb-4">
          <LogOut className="w-6 h-6" />
        </div>

        <h3 id="logout-confirm-title" className="text-base font-bold text-text">
          Konfirmasi Keluar Sesi
        </h3>
        <p className="text-xs text-muted mt-2 leading-relaxed">
          Apakah Anda yakin ingin keluar dari akun <strong className="text-text">{userName || 'Anda'}</strong>? Sesi kerja Anda akan diakhiri dengan aman.
        </p>

        <div className="mt-6 flex items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2.5 px-4 rounded-full bg-surface-raised border border-border text-text hover:bg-panel text-xs font-semibold cursor-pointer transition-colors"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={() => {
              onConfirm();
              onClose();
            }}
            className="flex-1 py-2.5 px-4 rounded-full bg-[#b4531f] hover:bg-[#994318] text-white text-xs font-semibold cursor-pointer transition-colors"
          >
            Ya, Keluar
          </button>
        </div>
      </div>
    </div>
  );
};
