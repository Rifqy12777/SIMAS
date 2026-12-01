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
    <div className="fixed inset-0 z-50 bg-ink/60 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="bg-canvas rounded-[1.5rem] max-w-5xl w-full max-h-[95vh] flex flex-col overflow-hidden">
        {/* Modal Top Bar */}
        <div className="min-h-16 py-3 px-4 sm:px-6 bg-white flex flex-wrap items-center justify-between shrink-0 no-print gap-3">
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-ink truncate">
              Pratinjau Naskah Dinas: {letter.subject}
            </h3>
            <div className="flex items-center gap-2 mt-0.5">
              <span className="text-xs text-lilac-deep font-mono font-semibold">
                {letter.reference_number || letter.draft_number}
              </span>
              <span className="text-xs text-ink/40">|</span>
              <span className="text-xs text-ink/70">
                Format Resmi DKI Jakarta (KOP Standar SMKN 46)
              </span>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {/* Page View Filter */}
            {hasAttachment && (
              <div className="hidden sm:flex items-center bg-canvas p-1 rounded-full text-xs">
                <button
                  type="button"
                  onClick={() => setActiveView('all')}
                  className={`px-3 py-1 rounded-full font-semibold transition-colors cursor-pointer ${
                    activeView === 'all'
                      ? 'bg-ink text-white'
                      : 'text-ink/75 hover:text-ink'
                  }`}
                >
                  Semua Halaman
                </button>
                <button
                  type="button"
                  onClick={() => setActiveView('letter')}
                  className={`px-3 py-1 rounded-full font-semibold transition-colors cursor-pointer ${
                    activeView === 'letter'
                      ? 'bg-ink text-white'
                      : 'text-ink/75 hover:text-ink'
                  }`}
                >
                  Hal 1: Surat
                </button>
                <button
                  type="button"
                  onClick={() => setActiveView('attachment')}
                  className={`px-3 py-1 rounded-full font-semibold transition-colors cursor-pointer ${
                    activeView === 'attachment'
                      ? 'bg-ink text-white'
                      : 'text-ink/75 hover:text-ink'
                  }`}
                >
                  Hal 2: Lampiran
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={handleDownloadPDF}
              className="px-3.5 py-2 rounded-full bg-ink text-white text-xs font-semibold flex items-center gap-1.5 hover:bg-ink-soft transition-colors cursor-pointer"
              title="Unduh file dokumen PDF resmi ber-Kop Surat"
            >
              <Download className="w-4 h-4" />
              <span className="hidden sm:inline">Unduh PDF</span>
              <span className="sm:hidden">PDF</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadWord}
              className="px-3.5 py-2 rounded-full bg-lime text-ink text-xs font-semibold flex items-center gap-1.5 hover:bg-lime-soft transition-colors cursor-pointer"
              title="Unduh naskah dinas dalam format Microsoft Word (.doc) yang dapat diedit"
            >
              <FileText className="w-4 h-4" />
              <span className="hidden sm:inline">Unduh Word (.doc)</span>
              <span className="sm:hidden">Word</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="px-3.5 py-2 rounded-full bg-canvas text-ink text-xs font-semibold flex items-center gap-1.5 hover:bg-ink/10 transition-colors cursor-pointer"
              title="Cetak Naskah Dinas"
            >
              <Printer className="w-4 h-4" />
              <span className="hidden sm:inline">Cetak</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup pratinjau naskah dinas"
              className="p-2 text-ink/70 hover:text-ink rounded-full hover:bg-canvas transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Body / Document paper (monochrome white/black preserved) */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-8 bg-slate-200/60">
          <OfficialKopSurat
            settings={settings}
            letter={letter}
            showAttachmentPage={activeView === 'all' || activeView === 'attachment'}
          />
        </div>
      </div>
    </div>
  );
};
