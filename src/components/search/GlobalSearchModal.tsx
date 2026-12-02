import React, { useState, useEffect, useRef, useMemo } from 'react';
import { api } from '../../services/api';
import { IncomingLetter, OutgoingLetter, Disposition } from '../../types';
import { Search, X, Mail, Send, GitBranch, ArrowRight, Loader2, FileText } from 'lucide-react';
import { formatDateIndo } from '../../utils/formatters';
import { useDebounce } from '../../hooks/useDebounce';

interface GlobalSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigate: (tab: string) => void;
}

interface FlatResult {
  key: string;
  targetTab: string;
}

export const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({
  isOpen,
  onClose,
  onNavigate
}) => {
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebounce(query, 300);
  const [loading, setLoading] = useState(false);
  const [incoming, setIncoming] = useState<IncomingLetter[]>([]);
  const [outgoing, setOutgoing] = useState<OutgoingLetter[]>([]);
  const [dispositions, setDispositions] = useState<Disposition[]>([]);
  const [selectedIndex, setSelectedIndex] = useState<number>(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) {
      setQuery('');
      setSelectedIndex(0);
      return;
    }

    const timer = window.setTimeout(() => inputRef.current?.focus(), 50);

    setLoading(true);
    Promise.all([
      api.getIncomingLetters().catch(() => []),
      api.getOutgoingLetters().catch(() => []),
      api.getDispositions().catch(() => [])
    ])
      .then(([inc, out, disp]) => {
        setIncoming(inc);
        setOutgoing(out);
        setDispositions(disp);
      })
      .finally(() => setLoading(false));

    return () => {
      window.clearTimeout(timer);
    };
  }, [isOpen]);

  const q = debouncedQuery.toLowerCase().trim();

  const filteredInc = useMemo(
    () =>
      q
        ? incoming.filter(
            i =>
              i.agenda_number.toLowerCase().includes(q) ||
              i.letter_number.toLowerCase().includes(q) ||
              i.subject.toLowerCase().includes(q) ||
              i.sender_name.toLowerCase().includes(q)
          )
        : incoming.slice(0, 3),
    [incoming, q]
  );

  const filteredOut = useMemo(
    () =>
      q
        ? outgoing.filter(
            o =>
              (o.reference_number && o.reference_number.toLowerCase().includes(q)) ||
              o.draft_number.toLowerCase().includes(q) ||
              o.subject.toLowerCase().includes(q) ||
              o.recipient_name.toLowerCase().includes(q)
          )
        : outgoing.slice(0, 3),
    [outgoing, q]
  );

  const filteredDisp = useMemo(
    () =>
      q
        ? dispositions.filter(
            d =>
              d.instruction.toLowerCase().includes(q) ||
              (d.incoming_letter?.subject || '').toLowerCase().includes(q) ||
              (d.incoming_letter?.agenda_number || '').toLowerCase().includes(q) ||
              (d.recipients || []).some(r =>
                (r.user?.full_name || r.recipient_role || '').toLowerCase().includes(q)
              )
          )
        : dispositions.slice(0, 2),
    [dispositions, q]
  );

  const flatResults: FlatResult[] = useMemo(
    () => [
      ...filteredInc.map(i => ({ key: `inc-${i.id}`, targetTab: 'surat-masuk' })),
      ...filteredOut.map(o => ({ key: `out-${o.id}`, targetTab: 'surat-keluar' })),
      ...filteredDisp.map(d => ({ key: `disp-${d.id}`, targetTab: 'disposisi' }))
    ],
    [filteredInc, filteredOut, filteredDisp]
  );

  useEffect(() => {
    setSelectedIndex(0);
  }, [debouncedQuery]);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (flatResults.length > 0) {
          setSelectedIndex(prev => (prev + 1) % flatResults.length);
        }
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (flatResults.length > 0) {
          setSelectedIndex(prev => (prev - 1 + flatResults.length) % flatResults.length);
        }
      } else if (e.key === 'Enter' && flatResults.length > 0) {
        const chosen = flatResults[selectedIndex];
        if (chosen) {
          e.preventDefault();
          onNavigate(chosen.targetTab);
          onClose();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, flatResults, selectedIndex, onNavigate, onClose]);

  if (!isOpen) return null;

  const totalResults = flatResults.length;

  return (
    <div
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Pencarian Global SIMAS"
      className="fixed inset-0 z-50 bg-backdrop backdrop-blur-[2px] flex items-start justify-center pt-10 sm:pt-20 p-3 sm:p-4 overflow-y-auto"
    >
      <div
        onClick={e => e.stopPropagation()}
        className="bg-surface border border-border rounded-[1.5rem] max-w-2xl w-full overflow-hidden shadow-xl"
      >
        {/* Search Input Bar */}
        <div className="p-3 sm:p-4 flex items-center gap-2 sm:gap-3 bg-surface-raised border-b border-border">
          <div className="flex-1 min-w-0 flex items-center gap-2 bg-surface border border-border rounded-full px-3.5 sm:px-4 py-2">
            <Search className="w-4 h-4 text-muted shrink-0" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={e => setQuery(e.target.value)}
              aria-label="Kata kunci pencarian surat dan disposisi"
              placeholder="Cari surat masuk, surat keluar, atau disposisi..."
              className="flex-1 min-w-0 w-full bg-transparent text-sm text-text placeholder:text-muted focus:outline-none font-medium"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Bersihkan kata kunci"
                className="text-muted hover:text-text p-1 rounded-full hover:bg-surface-raised cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pencarian global"
            className="text-xs px-4 py-2 rounded-full bg-btn-primary text-btn-primary-text hover:bg-btn-primary-hover font-semibold cursor-pointer transition-colors shrink-0"
          >
            Tutup
          </button>
        </div>

        {/* Grouped Results */}
        <div className="max-h-[60vh] overflow-y-auto p-4 space-y-5">
          {loading ? (
            <div className="p-8 text-center text-muted flex flex-col items-center gap-2">
              <Loader2 className="w-6 h-6 animate-spin text-lilac-deep" />
              <span className="text-xs font-medium">Memuat indeks persuratan...</span>
            </div>
          ) : totalResults === 0 ? (
            <div className="p-8 text-center">
              <div className="w-11 h-11 rounded-full bg-sky text-sky-deep flex items-center justify-center mx-auto mb-2.5">
                <FileText className="w-5 h-5" />
              </div>
              <p className="text-sm text-text font-bold">Tidak ditemukan data yang cocok</p>
              <p className="text-xs text-muted mt-1">
                Coba gunakan kata kunci nomor surat, perihal, pengirim, atau instruksi disposisi lain.
              </p>
            </div>
          ) : (
            <>
              {/* Group 1: Surat masuk */}
              {filteredInc.length > 0 && (
                <section aria-label="Hasil surat masuk">
                  <div className="text-xs font-bold text-text px-2 mb-2 flex items-center justify-between">
                    <span>Surat masuk ({filteredInc.length})</span>
                    <span className="text-xs font-medium text-muted">Buka Surat Masuk</span>
                  </div>
                  <div className="space-y-1">
                    {filteredInc.map((item, idx) => {
                      const flatIdx = idx;
                      const isSelected = selectedIndex === flatIdx;
                      return (
                        <button
                          type="button"
                          key={item.id}
                          onMouseEnter={() => setSelectedIndex(flatIdx)}
                          onClick={() => {
                            onNavigate('surat-masuk');
                            onClose();
                          }}
                          className={`w-full p-3 rounded-[1rem] text-left flex items-start gap-3 transition-colors group cursor-pointer ${
                            isSelected ? 'bg-lime-soft' : 'hover:bg-surface-raised'
                          }`}
                        >
                          <div className="w-9 h-9 rounded-full bg-sky text-sky-deep flex items-center justify-center shrink-0 mt-0.5">
                            <Mail className="w-4 h-4" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-xs font-bold text-text font-mono">
                                {item.agenda_number}
                              </span>
                              <span className="text-xs text-muted font-mono">
                                · {item.letter_number}
                              </span>
                            </div>
                            <p className="text-sm text-text font-semibold truncate mt-0.5">
                              {item.subject}
                            </p>
                            <div className="flex items-center gap-2 text-xs text-muted mt-0.5">
                              <span>Dari: {item.sender_name}</span>
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums">{formatDateIndo(item.received_date)}</span>
                            </div>
                          </div>
                          <ArrowRight className="w-4 h-4 text-muted group-hover:text-text shrink-0 self-center" />
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Group 2: Surat keluar */}
              {filteredOut.length > 0 && (
                <section aria-label="Hasil surat keluar">
                  <div className="text-xs font-bold text-text px-2 mb-2 flex items-center justify-between">
                    <span>Surat keluar ({filteredOut.length})</span>
                    <span className="text-xs font-medium text-muted">Buka Surat Keluar</span>
                  </div>
                  <div className="space-y-1">
                    {filteredOut.map((item, idx) => {
                      const flatIdx = filteredInc.length + idx;
                      const isSelected = selectedIndex === flatIdx;
                      return (
                        <button
                          type="button"
                          key={item.id}
                          onMouseEnter={() => setSelectedIndex(flatIdx)}
                          onClick={() => {
                            onNavigate('surat-keluar');
                            onClose();
                          }}
                          className={`w-full p-3 rounded-[1rem] text-left flex items-start gap-3 transition-colors group cursor-pointer ${
                            isSelected ? 'bg-lime-soft' : 'hover:bg-surface-raised'
                          }`}
                        >
                          <div className="w-9 h-9 rounded-full bg-lime-soft text-lime-deep flex items-center justify-center shrink-0 mt-0.5">
                            <Send className="w-4 h-4" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-xs font-bold text-text font-mono">
                                {item.reference_number || item.draft_number}
                              </span>
                              <span className="text-xs text-muted font-medium capitalize">
                                · {item.status.replace(/_/g, ' ')}
                              </span>
                            </div>
                            <p className="text-sm text-text font-semibold truncate mt-0.5">
                              {item.subject}
                            </p>
                            <div className="flex items-center gap-2 text-xs text-muted mt-0.5">
                              <span>Tujuan: {item.recipient_name}</span>
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums">
                                {formatDateIndo(item.issued_date || item.creation_date)}
                              </span>
                            </div>
                          </div>
                          <ArrowRight className="w-4 h-4 text-muted group-hover:text-text shrink-0 self-center" />
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Group 3: Disposisi */}
              {filteredDisp.length > 0 && (
                <section aria-label="Hasil disposisi">
                  <div className="text-xs font-bold text-text px-2 mb-2 flex items-center justify-between">
                    <span>Disposisi ({filteredDisp.length})</span>
                    <span className="text-xs font-medium text-muted">Buka Disposisi</span>
                  </div>
                  <div className="space-y-1">
                    {filteredDisp.map((item, idx) => {
                      const flatIdx = filteredInc.length + filteredOut.length + idx;
                      const isSelected = selectedIndex === flatIdx;
                      return (
                        <button
                          type="button"
                          key={item.id}
                          onMouseEnter={() => setSelectedIndex(flatIdx)}
                          onClick={() => {
                            onNavigate('disposisi');
                            onClose();
                          }}
                          className={`w-full p-3 rounded-[1rem] text-left flex items-start gap-3 transition-colors group cursor-pointer ${
                            isSelected ? 'bg-lime-soft' : 'hover:bg-surface-raised'
                          }`}
                        >
                          <div className="w-9 h-9 rounded-full bg-lilac text-lilac-deep flex items-center justify-center shrink-0 mt-0.5">
                            <GitBranch className="w-4 h-4" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-xs font-bold text-text font-mono">
                                {item.incoming_letter?.agenda_number || 'Disposisi'}
                              </span>
                              <span className="text-xs text-muted font-medium capitalize">
                                · {item.status.replace(/_/g, ' ')}
                              </span>
                            </div>
                            <p className="text-sm text-text font-semibold truncate mt-0.5">
                              {item.instruction}
                            </p>
                            <div className="flex items-center gap-2 text-xs text-muted mt-0.5">
                              <span>
                                Tenggat: {item.deadline ? formatDateIndo(item.deadline) : 'Segera'}
                              </span>
                              {item.incoming_letter?.subject && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="truncate">{item.incoming_letter.subject}</span>
                                </>
                              )}
                            </div>
                          </div>
                          <ArrowRight className="w-4 h-4 text-muted group-hover:text-text shrink-0 self-center" />
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}
            </>
          )}
        </div>

        <div className="px-5 py-3 bg-surface-raised border-t border-border text-xs text-muted flex items-center justify-between">
          <span>Pencarian terpadu SIMAS</span>
          <span>Panah atas/bawah untuk pilih · Enter untuk buka · ESC tutup</span>
        </div>
      </div>
    </div>
  );
};
