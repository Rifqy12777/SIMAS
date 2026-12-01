import React, { useState, useRef, useEffect } from 'react';
import { HelpCircle } from 'lucide-react';

interface HelperTooltipProps {
  term: string;
  explanation: string;
}

export const HelperTooltip: React.FC<HelperTooltipProps> = ({ term, explanation }) => {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  return (
    <div ref={wrapRef} className="relative inline-flex items-center">
      <button
        type="button"
        onClick={() => setOpen(v => !v)}
        aria-label={`Penjelasan istilah ${term}`}
        aria-expanded={open}
        className="inline-flex items-center gap-1 text-xs font-semibold text-lilac-deep bg-lilac hover:bg-lilac/80 px-2.5 py-0.5 rounded-full transition-colors cursor-pointer"
      >
        <HelpCircle className="w-3.5 h-3.5" />
        <span>{term}</span>
      </button>

      {open && (
        <div
          role="tooltip"
          className="absolute left-0 top-full mt-2 z-40 w-72 bg-ink text-white text-xs leading-relaxed p-3.5 rounded-[1rem]"
        >
          <p className="font-bold text-lime mb-1">{term}</p>
          <p className="text-white/90">{explanation}</p>
        </div>
      )}
    </div>
  );
};
