import React, { useRef, useState } from 'react';
import { Upload, FileText, X, CheckCircle2, AlertCircle } from 'lucide-react';
import { api, UploadResponse } from '../../services/api';
import { validateAndPrepareUpload, formatFileSize, MAX_UPLOAD_SIZE_MB } from '../../utils/fileUtils';

interface FileAttachmentFieldProps {
  label?: string;
  helperText?: string;
  fileName?: string;
  filePath?: string;
  fileSize?: number;
  onUploaded: (res: UploadResponse) => void;
  onClear?: () => void;
}

export const FileAttachmentField: React.FC<FileAttachmentFieldProps> = ({
  label = 'Lampiran Berkas Digital',
  helperText = `Format harus PDF, JPG, atau PNG, maks. ${MAX_UPLOAD_SIZE_MB} MB.`,
  fileName,
  filePath,
  fileSize,
  onUploaded,
  onClear
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const [compressedNote, setCompressedNote] = useState('');

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setError('');
    setCompressedNote('');
    setProgress(5);
    setUploading(true);

    try {
      const prepared = await validateAndPrepareUpload(file);
      if (prepared.was_compressed) {
        setCompressedNote(
          `Gambar dikompresi dari ${formatFileSize(prepared.original_size)} menjadi ${formatFileSize(prepared.final_size)}`
        );
      }
      const res = await api.uploadFile(
        {
          file_name: prepared.file_name,
          mime_type: prepared.mime_type,
          data_base64: prepared.data_base64
        },
        pct => setProgress(pct)
      );
      onUploaded(res);
    } catch (err: any) {
      const fallback = `Format harus PDF, JPG, atau PNG, maks. ${MAX_UPLOAD_SIZE_MB} MB`;
      setError(err?.message ? err.message : fallback);
      setProgress(0);
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-2">
      <label className="block text-sm font-semibold text-text">{label}</label>

      {!fileName ? (
        <div className="border-2 border-dashed border-border hover:border-muted rounded-[1.5rem] p-4 sm:p-5 bg-surface-raised transition-colors">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-sky text-sky-deep flex items-center justify-center shrink-0">
                <Upload className="w-4 h-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-text">
                  Pilih pindaian surat atau dokumen pendukung
                </p>
                <p className="text-xs text-muted mt-0.5">{helperText}</p>
              </div>
            </div>
            <button
              type="button"
              disabled={uploading}
              onClick={() => inputRef.current?.click()}
              className="px-4 py-2 bg-btn-primary hover:bg-btn-primary-hover text-btn-primary-text text-xs font-semibold rounded-full transition-colors shrink-0 disabled:opacity-60 cursor-pointer"
            >
              {uploading ? 'Mengunggah...' : 'Pilih Berkas'}
            </button>
          </div>

          {uploading && (
            <div className="mt-4 space-y-1.5">
              <div className="flex items-center justify-between text-xs text-text font-semibold">
                <span>Mengunggah berkas...</span>
                <span className="tabular-nums">{progress}%</span>
              </div>
              <div className="w-full h-2.5 bg-border rounded-full overflow-hidden">
                <div
                  className="h-full bg-lime rounded-full transition-all duration-150"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 bg-lime-soft border border-lime-deep/20 rounded-[1.5rem]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-full bg-surface text-lime-deep flex items-center justify-center shrink-0">
              <FileText className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-text truncate">{fileName}</p>
              <div className="flex flex-wrap items-center gap-2 text-xs text-lime-deep font-medium">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>Terunggah</span>
                {fileSize ? (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{formatFileSize(fileSize)}</span>
                  </>
                ) : null}
                {compressedNote && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{compressedNote}</span>
                  </>
                )}
                {filePath && (
                  <>
                    <span aria-hidden="true">·</span>
                    <a
                      href={filePath}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline font-semibold text-lilac-deep hover:text-text"
                    >
                      Lihat berkas
                    </a>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="px-3.5 py-1.5 text-xs font-semibold text-text bg-surface border border-border rounded-full hover:bg-panel cursor-pointer transition-colors"
            >
              Ganti
            </button>
            {onClear && (
              <button
                type="button"
                onClick={onClear}
                aria-label="Hapus lampiran berkas"
                className="w-8 h-8 flex items-center justify-center text-muted hover:text-peach-deep hover:bg-peach rounded-full cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      )}

      <input
        ref={inputRef}
        type="file"
        accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
        onChange={handleFileChange}
        className="hidden"
      />

      {error && (
        <p
          role="alert"
          className="inline-flex items-center gap-1.5 text-xs text-peach-deep bg-peach px-3.5 py-1.5 rounded-full font-semibold mt-1"
        >
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
};
