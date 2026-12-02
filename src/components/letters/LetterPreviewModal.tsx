import React, { useState } from 'react';
import { OutgoingLetter, SchoolSettings } from '../../types';
import { OfficialKopSurat } from './OfficialKopSurat';
import { exportOfficialLetterToPDF, exportOfficialLetterToWord } from '../../utils/exportUtils';
import { X, Printer, Download, FileText, Layers, FileCode } from 'lucide-react';

interface LetterPreviewModalProps {
  letter: OutgoingLetter | null;
  settings: SchoolSettings;
  onClose: () => void;
}

export const LetterPreviewModal: React.FC<LetterPreviewModalProps> = ({
  letter,
  settings,
  onClose
}) => {
  const [activeView, setActiveView] = useState<'all' | 'letter' | 'attachment'>('all');

  if (!letter) return null;

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPDF = () => {
    exportOfficialLetterToPDF(letter, settings);
  };

  const handleDownloadWord = () => {
    exportOfficialLetterToWord(letter, settings);
  };

  const hasAttachment = letter.has_attachment_page !== false && (letter.enclosure !== '-' || letter.attachment_title);

  return (
    <div className="fixed inset-0 z-50 bg-backdrop backdrop-blur-[2px] flex items-start sm:items-center justify-center p-2 sm:p-5 overflow-y-auto">
      <div className="bg-panel border border-border rounded-[1.5rem] max-w-5xl w-full max-h-[92dvh] my-auto flex flex-col overflow-hidden">
        {/* Modal Top Bar */}
        <div className="py-3 px-4 sm:px-6 bg-surface border-b border-border flex flex-wrap items-center justify-between shrink-0 no-print gap-2.5">
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-text truncate">
              Pratinjau Naskah Dinas: {letter.subject}
            </h3>
            <div className="flex items-center gap-2 mt-0.5">
              <span className="text-xs text-lilac-deep font-mono font-semibold">
                {letter.reference_number || letter.draft_number}
              </span>
              <span className="text-xs text-border">|</span>
              <span className="text-xs text-muted">
                Format Resmi DKI Jakarta (KOP Standar SMKN 46)
              </span>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-between sm:justify-end">
            {/* Page View Filter */}
            {hasAttachment && (
              <div className="flex items-center bg-surface-raised border border-border p-1 rounded-full text-xs overflow-x-auto max-w-full">
                <button
                  type="button"
                  onClick={() => setActiveView('all')}
                  className={`px-3 py-1 rounded-full font-semibold transition-colors cursor-pointer ${
                    activeView === 'all'
                      ? 'bg-btn-primary text-btn-primary-text'
                      : 'text-muted hover:text-text'
                  }`}
                >
                  Semua Halaman
                </button>
                <button
                  type="button"
                  onClick={() => setActiveView('letter')}
                  className={`px-3 py-1 rounded-full font-semibold transition-colors cursor-pointer ${
                    activeView === 'letter'
                      ? 'bg-btn-primary text-btn-primary-text'
                      : 'text-muted hover:text-text'
                  }`}
                >
                  Hal 1: Surat
                </button>
                <button
                  type="button"
                  onClick={() => setActiveView('attachment')}
                  className={`px-3 py-1 rounded-full font-semibold transition-colors cursor-pointer ${
                    activeView === 'attachment'
                      ? 'bg-btn-primary text-btn-primary-text'
                      : 'text-muted hover:text-text'
                  }`}
                >
                  Hal 2: Lampiran
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={handleDownloadPDF}
              className="px-3.5 py-2 rounded-full bg-btn-primary text-btn-primary-text text-xs font-semibold flex items-center gap-1.5 hover:bg-btn-primary-hover transition-colors cursor-pointer"
              title="Unduh file dokumen PDF resmi ber-Kop Surat"
            >
              <Download className="w-4 h-4" />
              <span className="hidden sm:inline">Unduh PDF</span>
              <span className="sm:hidden">PDF</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadWord}
              className="px-3.5 py-2 rounded-full bg-lime text-ink-fixed text-xs font-semibold flex items-center gap-1.5 hover:opacity-90 transition-colors cursor-pointer"
              title="Unduh naskah dinas dalam format Microsoft Word (.doc) yang dapat diedit"
            >
              <FileText className="w-4 h-4" />
              <span className="hidden sm:inline">Unduh Word (.doc)</span>
              <span className="sm:hidden">Word</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="px-3.5 py-2 rounded-full bg-surface-raised border border-border text-text text-xs font-semibold flex items-center gap-1.5 hover:bg-panel transition-colors cursor-pointer"
              title="Cetak Naskah Dinas"
            >
              <Printer className="w-4 h-4" />
              <span className="hidden sm:inline">Cetak</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup pratinjau naskah dinas"
              className="p-2 text-muted hover:text-text rounded-full hover:bg-surface-raised transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Body / Document paper (monochrome white/black preserved) */}
        <div className="flex-1 overflow-auto p-2.5 sm:p-8 bg-surface-raised">
          <div className="min-w-[680px] sm:min-w-0 mx-auto max-w-[850px]">
            <OfficialKopSurat
              settings={settings}
              letter={letter}
              showAttachmentPage={activeView === 'all' || activeView === 'attachment'}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
