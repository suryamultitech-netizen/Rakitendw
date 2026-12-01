export const MAX_REVISION_ZIP_BYTES = 25 * 1024 * 1024;
const MAX_ZIP_ENTRIES = 300;

export interface InspectedRevisionZip {
  file: File;
  originalFilename: string;
  sizeBytes: number;
  fileCount: number;
  hasIndexHtml: boolean;
  detectedWebsiteName: string;
}

function isSafeRelativeZipPath(entryName: string): boolean {
  if (!entryName || entryName.startsWith('/') || entryName.startsWith('\\')) return false;
  if (entryName.includes('\0')) return false;
  const normalized = entryName.replace(/\\/g, '/');
  if (normalized.startsWith('__MACOSX/')) return false;
  const segments = normalized.split('/');
  return !segments.some((seg) => seg === '..');
}

function guessSiteNameFromZipFilename(filename: string): string {
  const stem = filename.replace(/\.zip$/i, '').trim();
  if (!stem) return '';
  // Format umum: 6281234567890-nama-website-umkm
  const cleaned = stem
    .replace(/^(?:62|0)\d{8,14}[-_]+/, '')
    .replace(/[-_]+(?:umkm|corporate|personal|revisi)$/i, '')
    .replace(/[-_]+/g, ' ')
    .trim();
  if (!cleaned) return '';
  return cleaned
    .split(/\s+/)
    .map((word) => (word ? word[0].toUpperCase() + word.slice(1) : ''))
    .join(' ')
    .slice(0, 90);
}

function extractTitleFromHtml(html: string): string {
  const match = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html);
  if (!match) return '';
  const raw = match[1]
    .replace(/\s+/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .trim();
  if (!raw) return '';
  const primarySegment = raw.split(/\s+[—–|·]\s+/)[0]?.trim() || raw;
  return primarySegment.slice(0, 90);
}

export async function inspectRevisionZipFile(file: File): Promise<InspectedRevisionZip> {
  if (!file || file.size < 22) {
    throw new Error('File ZIP kosong atau rusak. Pilih file ZIP website yang dikirimkan Admin via WA.');
  }

  const lowerName = file.name.toLowerCase();
  const isZipType =
    lowerName.endsWith('.zip') ||
    file.type === 'application/zip' ||
    file.type === 'application/x-zip-compressed' ||
    file.type === 'multipart/x-zip';
  if (!isZipType) {
    throw new Error('Format berkas harus berupa file .zip yang dikirimkan Admin lewat WhatsApp.');
  }

  if (file.size > MAX_REVISION_ZIP_BYTES) {
    throw new Error('Ukuran file ZIP melebihi batas maksimal 25 MB.');
  }

  // Verify ZIP local file / empty archive magic bytes (PK\x03\x04 or PK\x05\x06)
  const head = new Uint8Array(await file.slice(0, 4).arrayBuffer());
  const validSignature =
    head[0] === 0x50 &&
    head[1] === 0x4b &&
    ((head[2] === 0x03 && head[3] === 0x04) || (head[2] === 0x05 && head[3] === 0x06));
  if (!validSignature) {
    throw new Error('Berkas yang dipilih bukan arsip ZIP yang valid. Pastikan Anda mengunggah file .zip asli dari Admin.');
  }

  const { default: JSZip } = await import('jszip');
  let archive;
  try {
    archive = await JSZip.loadAsync(file);
  } catch {
    throw new Error('File ZIP tidak dapat dibuka (mungkin rusak atau terkunci kata sandi).');
  }

  const entries = Object.values(archive.files).filter((entry) => !entry.dir);
  if (entries.length === 0) {
    throw new Error('File ZIP tidak berisi berkas website apa pun.');
  }
  if (entries.length > MAX_ZIP_ENTRIES) {
    throw new Error('Jumlah berkas di dalam ZIP terlalu banyak untuk diproses.');
  }

  let safeFileCount = 0;
  let indexEntryName: string | null = null;

  for (const entry of entries) {
    if (!isSafeRelativeZipPath(entry.name)) {
      throw new Error('Struktur path di dalam file ZIP tidak valid. Gunakan file ZIP asli dari Admin.');
    }
    safeFileCount += 1;
    const normalized = entry.name.replace(/\\/g, '/').toLowerCase();
    if (normalized === 'index.html' || normalized.endsWith('/index.html')) {
      if (!indexEntryName || normalized === 'index.html') {
        indexEntryName = entry.name;
      }
    }
  }

  let detectedWebsiteName = '';
  if (indexEntryName) {
    try {
      const htmlText = await archive.file(indexEntryName)?.async('string');
      if (htmlText) {
        detectedWebsiteName = extractTitleFromHtml(htmlText);
      }
    } catch {
      // Fallback to filename below
    }
  }

  if (!detectedWebsiteName) {
    detectedWebsiteName = guessSiteNameFromZipFilename(file.name);
  }

  return {
    file,
    originalFilename: file.name,
    sizeBytes: file.size,
    fileCount: safeFileCount,
    hasIndexHtml: Boolean(indexEntryName),
    detectedWebsiteName,
  };
}

function slugifySegment(input: string): string {
  const cleaned = (input || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return cleaned || 'website';
}

export interface BuildRevisionZipOptions {
  waDigits: string;
  websiteName: string;
  customerName: string;
  trackName: string;
  revisionCount: number;
  revisionNotes: string;
  receiptNumber: string;
  paymentMethod: string;
  totalFormatted: string;
  paymentProofJpg: Blob;
}

export async function buildRevisionSubmissionZip(
  sourceZipFile: File,
  options: BuildRevisionZipOptions
): Promise<{
  blob: Blob;
  filename: string;
  proofFilename: string;
}> {
  const { default: JSZip } = await import('jszip');
  const sourceArchive = await JSZip.loadAsync(sourceZipFile);
  const outZip = new JSZip();

  for (const entry of Object.values(sourceArchive.files)) {
    if (entry.dir) continue;
    if (!isSafeRelativeZipPath(entry.name)) continue;
    const bytes = await entry.async('uint8array');
    outZip.file(entry.name, bytes);
  }

  const waPart = options.waDigits || 'nomor-wa';
  const namePart = slugifySegment(options.websiteName || sourceZipFile.name.replace(/\.zip$/i, ''));
  const filename = `${waPart}-${namePart}-revisi.zip`;
  const proofFilename = filename.replace(/\.zip$/i, '.jpg');

  const proofBytes = await options.paymentProofJpg.arrayBuffer();
  outZip.file(proofFilename, proofBytes);

  const notesContent = [
    '=== PERMINTAAN REVISI WEBSITE — RAKITENDW.ID ===',
    `Waktu Pengajuan   : ${new Date().toLocaleString('id-ID')}`,
    `Nama Pemesan      : ${options.customerName || '-'}`,
    `No. WhatsApp      : +${options.waDigits || '-'}`,
    `Nama Website      : ${options.websiteName || '-'}`,
    `Kategori Jalur    : ${options.trackName}`,
    `Jumlah Revisi     : ${options.revisionCount}x Revisi`,
    `Total Pembayaran  : ${options.totalFormatted}`,
    `Metode Pembayaran : ${options.paymentMethod}`,
    `Nomor Resi        : ${options.receiptNumber || '-'}`,
    `File ZIP Sumber   : ${sourceZipFile.name}`,
    `Bukti Pembayaran  : ${proofFilename}`,
    '',
    'Catatan Perubahan yang Diminta:',
    options.revisionNotes.trim() || '(Akan disampaikan langsung kepada Admin melalui WhatsApp)',
    '',
  ].join('\n');

  outZip.file('CATATAN-REVISI.txt', notesContent);

  const blob = await outZip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: 9 },
  });

  return {
    blob,
    filename,
    proofFilename,
  };
}
