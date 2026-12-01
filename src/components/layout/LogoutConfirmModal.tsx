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
      className="fixed inset-0 z-50 bg-ink/60 backdrop-blur-[2px] flex items-center justify-center p-4"
    >
      <div
        onClick={e => e.stopPropagation()}
        className="bg-white rounded-[1.5rem] max-w-sm w-full overflow-hidden p-6 text-center"
      >
        <div className="w-12 h-12 rounded-full bg-peach text-peach-deep flex items-center justify-center mx-auto mb-4">
          <LogOut className="w-6 h-6" />
        </div>

        <h3 id="logout-confirm-title" className="text-base font-bold text-ink">
          Konfirmasi Keluar Sesi
        </h3>
        <p className="text-xs text-ink/80 mt-2 leading-relaxed">
          Apakah Anda yakin ingin keluar dari akun <strong className="text-ink">{userName || 'Anda'}</strong>? Sesi kerja Anda akan diakhiri dengan aman.
        </p>

        <div className="mt-6 flex items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2.5 px-4 rounded-full bg-canvas text-ink hover:bg-ink/10 text-xs font-semibold cursor-pointer transition-colors"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={() => {
              onConfirm();
              onClose();
            }}
            className="flex-1 py-2.5 px-4 rounded-full bg-peach-deep hover:bg-peach-deep/90 text-white text-xs font-semibold cursor-pointer transition-colors"
          >
            Ya, Keluar
          </button>
        </div>
      </div>
    </div>
  );
};
