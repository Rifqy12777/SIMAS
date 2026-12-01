export const MAX_UPLOAD_SIZE_MB = 5;
export const MAX_UPLOAD_SIZE_BYTES = MAX_UPLOAD_SIZE_MB * 1024 * 1024;
export const ALLOWED_UPLOAD_MIME_TYPES = ['application/pdf', 'image/jpeg', 'image/png'] as const;

export interface PreparedUpload {
  file_name: string;
  mime_type: string;
  data_base64: string;
  original_size: number;
  final_size: number;
  was_compressed: boolean;
}

export function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function readAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Gagal membaca berkas.'));
    reader.readAsDataURL(blob);
  });
}

async function compressImageFile(file: File): Promise<{ blob: Blob; mime: string }> {
  const dataUrl = await readAsDataUrl(file);
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Berkas gambar tidak dapat diproses.'));
    image.src = dataUrl;
  });

  const maxDim = 1600;
  let { width, height } = img;
  if (width > maxDim || height > maxDim) {
    const ratio = Math.min(maxDim / width, maxDim / height);
    width = Math.round(width * ratio);
    height = Math.round(height * ratio);
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { blob: file, mime: file.type };

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  const outputMime = file.type === 'image/png' && file.size < 600 * 1024 ? 'image/png' : 'image/jpeg';
  const quality = 0.82;

  const compressedBlob = await new Promise<Blob | null>(resolve =>
    canvas.toBlob(resolve, outputMime, quality)
  );

  if (!compressedBlob || compressedBlob.size >= file.size) {
    return { blob: file, mime: file.type };
  }

  return { blob: compressedBlob, mime: outputMime };
}

export async function validateAndPrepareUpload(file: File): Promise<PreparedUpload> {
  const normalizedMime =
    file.type === 'image/jpg' ? 'image/jpeg' : file.type;

  if (!ALLOWED_UPLOAD_MIME_TYPES.includes(normalizedMime as any)) {
    throw new Error('Format berkas harus PDF, JPG, atau PNG.');
  }

  if (file.size === 0) {
    throw new Error('Berkas kosong tidak dapat diunggah.');
  }

  // Allow slightly larger raw images if compression shrinks them under 5 MB,
  // but reject huge files upfront (> 15 MB) or PDFs > 5 MB
  if (normalizedMime === 'application/pdf' && file.size > MAX_UPLOAD_SIZE_BYTES) {
    throw new Error(`Ukuran PDF melebihi batas maksimal ${MAX_UPLOAD_SIZE_MB} MB (${formatFileSize(file.size)}).`);
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error(`Ukuran berkas terlalu besar (${formatFileSize(file.size)}). Batas maksimal ${MAX_UPLOAD_SIZE_MB} MB.`);
  }

  let finalBlob: Blob = file;
  let finalMime = normalizedMime;
  let wasCompressed = false;

  if (normalizedMime.startsWith('image/') && file.size > 350 * 1024) {
    const compressed = await compressImageFile(file);
    finalBlob = compressed.blob;
    finalMime = compressed.mime;
    wasCompressed = compressed.blob.size < file.size;
  }

  if (finalBlob.size > MAX_UPLOAD_SIZE_BYTES) {
    throw new Error(`Ukuran berkas setelah kompresi masih melebihi ${MAX_UPLOAD_SIZE_MB} MB (${formatFileSize(finalBlob.size)}).`);
  }

  const dataUrl = await readAsDataUrl(finalBlob);
  return {
    file_name: file.name,
    mime_type: finalMime,
    data_base64: dataUrl,
    original_size: file.size,
    final_size: finalBlob.size,
    was_compressed: wasCompressed
  };
}
