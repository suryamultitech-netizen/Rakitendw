import express, { type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import {
  GeminiApiError,
  MAX_PDF_BYTES,
  MAX_PROOF_IMAGE_BYTES,
  parsePdfBufferWithGemini,
  polishCopyServerWithGemini,
  verifyPaymentReceiptBufferWithGemini,
} from './gemini.ts';
import type { WebsiteTrack } from '../src/types/site.ts';

const TARGET_DRIVE_FOLDER = 'Web studio';
const TARGET_DRIVE_OWNER = 'rakitendw@gmail.com';
const MAX_ZIP_BYTES = 35 * 1024 * 1024;
const VALID_TRACKS: ReadonlySet<WebsiteTrack> = new Set(['umkm', 'corporate', 'personal']);

export function normalizeTrack(value: unknown): WebsiteTrack {
  if (typeof value === 'string' && VALID_TRACKS.has(value as WebsiteTrack)) {
    return value as WebsiteTrack;
  }
  return 'umkm';
}

function parseAllowedAppsScriptUrl(raw: string): { url: URL | null; isDevUrl: boolean } {
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== 'https:') return { url: null, isDevUrl: false };
    if (
      parsed.hostname !== 'script.google.com' &&
      parsed.hostname !== 'script.googleusercontent.com'
    ) {
      return { url: null, isDevUrl: false };
    }
    const isDevUrl = /\/dev\/?$/i.test(parsed.pathname);
    return { url: parsed, isDevUrl };
  } catch {
    return { url: null, isDevUrl: false };
  }
}

export const pdfUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_PDF_BYTES, files: 1 },
});

export const receiptUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_PROOF_IMAGE_BYTES, files: 1 },
});

export const zipUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_ZIP_BYTES, files: 1 },
});

export async function handleParsePdf(req: Request, res: Response): Promise<void> {
  try {
    const file = req.file;
    if (!file || !file.buffer) {
      res.status(400).json({ error: 'Silakan pilih file PDF terlebih dahulu.' });
      return;
    }
    const track = normalizeTrack(req.body?.track);
    const data = await parsePdfBufferWithGemini(file.buffer, track);
    res.json(data);
  } catch (err) {
    const status = err instanceof GeminiApiError ? err.statusCode : 500;
    const message =
      err instanceof Error
        ? err.message
        : 'Gagal memproses dokumen PDF dengan AI. Silakan coba lagi.';
    res.status(status).json({ error: message });
  }
}

export async function handlePolishCopy(req: Request, res: Response): Promise<void> {
  try {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const result = await polishCopyServerWithGemini({
      track: normalizeTrack(body.track),
      name: typeof body.name === 'string' ? body.name : '',
      category: typeof body.category === 'string' ? body.category : '',
      headline: typeof body.headline === 'string' ? body.headline : '',
      shortDescription: typeof body.shortDescription === 'string' ? body.shortDescription : '',
      story: typeof body.story === 'string' ? body.story : '',
      highlights: Array.isArray(body.highlights) ? body.highlights : [],
    });
    res.json(result);
  } catch (err) {
    const status = err instanceof GeminiApiError ? err.statusCode : 500;
    const message =
      err instanceof Error
        ? err.message
        : 'Gagal menyempurnakan kalimat saat ini. Silakan coba lagi.';
    res.status(status).json({ error: message });
  }
}

export async function handleVerifyReceipt(req: Request, res: Response): Promise<void> {
  try {
    const file = req.file;
    if (!file || !file.buffer) {
      res.status(400).json({ error: 'Silakan pilih gambar bukti pembayaran terlebih dahulu.' });
      return;
    }
    const result = await verifyPaymentReceiptBufferWithGemini(file.buffer);
    res.json(result);
  } catch (err) {
    const status = err instanceof GeminiApiError ? err.statusCode : 500;
    const message =
      err instanceof Error
        ? err.message
        : 'Gagal memeriksa gambar bukti pembayaran saat ini. Silakan coba lagi.';
    res.status(status).json({ error: message });
  }
}

const ADMIN_SPREADSHEET_NAME = 'Catatan Admin Pembayaran RakitenDW';
const ADMIN_EXCEL_FILENAME = 'Catatan-Admin-Pembayaran-RakitenDW.xlsx';

function sanitizeSpreadsheetCell(value: unknown, maxLen = 180): string {
  const cleaned = (typeof value === 'string' ? value : '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
  if (!cleaned) return '-';
  // Prevent Excel/Sheets formula injection on user-supplied values
  if (/^[=+\-@]/.test(cleaned)) {
    return `'${cleaned}`;
  }
  return cleaned;
}

function sanitizePhoneForSpreadsheet(value: unknown): string {
  const digits = (typeof value === 'string' ? value : '').replace(/\D/g, '').slice(0, 20);
  if (!digits) return '-';
  return digits;
}

export async function handleDriveUpload(req: Request, res: Response): Promise<void> {
  const filename =
    typeof req.body?.filename === 'string' && req.body.filename.trim()
      ? req.body.filename.trim().slice(0, 180)
      : 'website-package.zip';
  const proofFilename =
    typeof req.body?.proofFilename === 'string' && req.body.proofFilename.trim()
      ? req.body.proofFilename.trim().slice(0, 180)
      : 'bukti-pembayaran.jpg';

  const webhookRaw = (
    process.env.GOOGLE_DRIVE_WEBHOOK_URL ||
    process.env.VITE_GOOGLE_DRIVE_WEBHOOK_URL ||
    ''
  ).trim();

  if (!webhookRaw) {
    res.json({
      ok: false,
      filename,
      proofFilename,
      folderName: TARGET_DRIVE_FOLDER,
      error: `Koneksi otomatis ke Google Drive (${TARGET_DRIVE_FOLDER} / ${TARGET_DRIVE_OWNER}) belum dikonfigurasi. Tambahkan GOOGLE_DRIVE_WEBHOOK_URL di variabel lingkungan agar paket ZIP & catatan Excel tersimpan otomatis.`,
    });
    return;
  }

  const { url: allowedUrl, isDevUrl } = parseAllowedAppsScriptUrl(webhookRaw);
  if (!allowedUrl) {
    res.status(400).json({
      ok: false,
      filename,
      proofFilename,
      folderName: TARGET_DRIVE_FOLDER,
      error:
        'GOOGLE_DRIVE_WEBHOOK_URL tidak valid. Gunakan URL Web App resmi dari script.google.com yang berakhiran /exec.',
    });
    return;
  }
  if (isDevUrl) {
    res.status(400).json({
      ok: false,
      filename,
      proofFilename,
      folderName: TARGET_DRIVE_FOLDER,
      error:
        'GOOGLE_DRIVE_WEBHOOK_URL menggunakan URL uji coba (/dev). Ganti dengan URL Web App produksi yang berakhiran /exec lalu redeploy.',
    });
    return;
  }

  const file = req.file;
  if (!file || !file.buffer || file.buffer.length < 4) {
    res.status(400).json({
      ok: false,
      filename,
      proofFilename,
      folderName: TARGET_DRIVE_FOLDER,
      error: 'Berkas ZIP tidak ditemukan untuk diunggah.',
    });
    return;
  }

  let metadata: Record<string, unknown> = {};
  if (typeof req.body?.metadata === 'string') {
    try {
      const parsedMeta = JSON.parse(req.body.metadata);
      if (parsedMeta && typeof parsedMeta === 'object') {
        metadata = parsedMeta as Record<string, unknown>;
      }
    } catch {
      metadata = {};
    }
  }

  let rawAdminLog: Record<string, unknown> = {};
  if (typeof req.body?.adminLog === 'string') {
    try {
      const parsedLog = JSON.parse(req.body.adminLog);
      if (parsedLog && typeof parsedLog === 'object') {
        rawAdminLog = parsedLog as Record<string, unknown>;
      }
    } catch {
      rawAdminLog = {};
    }
  }

  const timestampWib = new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Jakarta',
  }).format(new Date());

  const adminLog = {
    namaUser: sanitizeSpreadsheetCell(
      rawAdminLog.namaUser ?? metadata.customerName ?? metadata.siteTitle,
      120
    ),
    noWaUser: sanitizePhoneForSpreadsheet(rawAdminLog.noWaUser ?? metadata.waNumber),
    namaWebsite: sanitizeSpreadsheetCell(
      rawAdminLog.namaWebsite ?? metadata.selectedDomain ?? metadata.siteTitle,
      140
    ),
    nomorResiPembayaran: sanitizeSpreadsheetCell(
      rawAdminLog.nomorResiPembayaran ?? metadata.receiptNumber,
      90
    ),
    paketAtauRevisi: sanitizeSpreadsheetCell(
      rawAdminLog.paketAtauRevisi ??
        [metadata.selectedPlan, metadata.billingCycle].filter(Boolean).join(' · '),
      180
    ),
    waktuPembayaran: `${timestampWib} WIB`,
  };

  const webhookSecret = (
    process.env.GOOGLE_DRIVE_WEBHOOK_SECRET ||
    process.env.VITE_GOOGLE_DRIVE_WEBHOOK_SECRET ||
    ''
  ).trim();

  const payload = {
    secret: webhookSecret || undefined,
    folderName: TARGET_DRIVE_FOLDER,
    fileType: 'website_zip',
    filename,
    mimeType: 'application/zip',
    base64Data: file.buffer.toString('base64'),
    spreadsheetName: ADMIN_SPREADSHEET_NAME,
    excelFilename: ADMIN_EXCEL_FILENAME,
    adminLog,
    adminLogRow: [
      adminLog.namaUser,
      adminLog.noWaUser,
      adminLog.namaWebsite,
      adminLog.nomorResiPembayaran,
      adminLog.paketAtauRevisi,
      adminLog.waktuPembayaran,
      filename,
    ],
    metadata: {
      ...metadata,
      targetDriveOwner: TARGET_DRIVE_OWNER,
      zipFilename: filename,
      proofFilename,
    },
  };

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 45000);

  try {
    const resp = await fetch(allowedUrl.toString(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json;charset=utf-8' },
      body: JSON.stringify(payload),
      redirect: 'follow',
      signal: controller.signal,
    });

    const rawText = await resp.text();
    let parsed: {
      ok?: boolean;
      fileUrl?: string;
      spreadsheetUpdated?: boolean;
      spreadsheetUrl?: string;
      excelFilename?: string;
      spreadsheetError?: string;
      error?: string;
    } | null = null;
    try {
      parsed = JSON.parse(rawText) as {
        ok?: boolean;
        fileUrl?: string;
        spreadsheetUpdated?: boolean;
        spreadsheetUrl?: string;
        excelFilename?: string;
        spreadsheetError?: string;
        error?: string;
      };
    } catch {
      parsed = null;
    }

    if (!resp.ok || !parsed || parsed.ok !== true) {
      const looksLikeHtml = /^\s*<!doctype html|^\s*<html/i.test(rawText);
      const fallbackError = looksLikeHtml
        ? `Webhook Google Apps Script (${TARGET_DRIVE_OWNER}) mengembalikan halaman HTML bukan JSON (HTTP ${resp.status}). Pastikan Anda memakai URL /exec hasil deploy terbaru di akun ${TARGET_DRIVE_OWNER}, menyetel "Who has access" ke "Anyone", dan sudah menjalankan setupAuthorize().`
        : `Gagal mengunggah berkas ke folder ${TARGET_DRIVE_FOLDER} (${TARGET_DRIVE_OWNER}) (HTTP ${resp.status}). Pastikan Web App Apps Script sudah di-deploy di akun ${TARGET_DRIVE_OWNER} dengan akses "Anyone".`;

      res.status(502).json({
        ok: false,
        filename,
        proofFilename,
        folderName: TARGET_DRIVE_FOLDER,
        error: parsed?.error || fallbackError,
      });
      return;
    }

    res.json({
      ok: true,
      filename,
      proofFilename,
      folderName: TARGET_DRIVE_FOLDER,
      fileUrl: typeof parsed.fileUrl === 'string' ? parsed.fileUrl : undefined,
      spreadsheetUpdated: parsed.spreadsheetUpdated === true,
      excelFilename:
        typeof parsed.excelFilename === 'string' ? parsed.excelFilename : ADMIN_EXCEL_FILENAME,
      spreadsheetUrl:
        typeof parsed.spreadsheetUrl === 'string' ? parsed.spreadsheetUrl : undefined,
      spreadsheetError:
        typeof parsed.spreadsheetError === 'string' ? parsed.spreadsheetError : undefined,
    });
  } catch {
    res.status(502).json({
      ok: false,
      filename,
      proofFilename,
      folderName: TARGET_DRIVE_FOLDER,
      error:
        'Terjadi gangguan jaringan atau timeout saat mengirim file ZIP & catatan admin ke Google Drive.',
    });
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function handleDriveStatus(_req: Request, res: Response): Promise<void> {
  const webhookRaw = (
    process.env.GOOGLE_DRIVE_WEBHOOK_URL ||
    process.env.VITE_GOOGLE_DRIVE_WEBHOOK_URL ||
    ''
  ).trim();

  if (!webhookRaw) {
    res.json({
      ok: false,
      configured: false,
      targetFolder: TARGET_DRIVE_FOLDER,
      targetOwner: TARGET_DRIVE_OWNER,
      detail:
        'GOOGLE_DRIVE_WEBHOOK_URL belum diisi pada variabel lingkungan server (Vercel Environment Variables / AI Studio Secrets).',
    });
    return;
  }

  const { url: allowedUrl, isDevUrl } = parseAllowedAppsScriptUrl(webhookRaw);
  if (!allowedUrl) {
    res.json({
      ok: false,
      configured: true,
      urlValid: false,
      targetFolder: TARGET_DRIVE_FOLDER,
      targetOwner: TARGET_DRIVE_OWNER,
      detail: 'Format GOOGLE_DRIVE_WEBHOOK_URL tidak valid. Harus URL HTTPS dari script.google.com.',
    });
    return;
  }

  if (isDevUrl) {
    res.json({
      ok: false,
      configured: true,
      urlValid: false,
      targetFolder: TARGET_DRIVE_FOLDER,
      targetOwner: TARGET_DRIVE_OWNER,
      detail:
        'GOOGLE_DRIVE_WEBHOOK_URL berakhiran /dev (khusus uji coba). Ganti dengan URL Web App produksi yang berakhiran /exec lalu redeploy.',
    });
    return;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 15000);

  try {
    const resp = await fetch(allowedUrl.toString(), {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
    });
    const rawText = await resp.text();
    let parsed: {
      ok?: boolean;
      effectiveUser?: string;
      folderName?: string;
      excelFilename?: string;
    } | null = null;
    try {
      parsed = JSON.parse(rawText) as {
        ok?: boolean;
        effectiveUser?: string;
        folderName?: string;
        excelFilename?: string;
      };
    } catch {
      parsed = null;
    }

    if (!resp.ok || !parsed || parsed.ok !== true) {
      const looksLikeHtml = /^\s*<!doctype html|^\s*<html/i.test(rawText);
      res.json({
        ok: false,
        configured: true,
        urlValid: true,
        webhookReachable: true,
        webhookReturnsJson: false,
        httpStatus: resp.status,
        targetFolder: TARGET_DRIVE_FOLDER,
        targetOwner: TARGET_DRIVE_OWNER,
        detail: looksLikeHtml
          ? 'Apps Script mengembalikan halaman HTML/login, bukan JSON. Pastikan Web App di-deploy dengan "Execute as: Me" dan "Who has access: Anyone", lalu salin URL /exec terbaru.'
          : `Apps Script mengembalikan respons tidak valid (HTTP ${resp.status}). Pastikan Code.gs terbaru sudah di-deploy.`,
      });
      return;
    }

    res.json({
      ok: true,
      configured: true,
      urlValid: true,
      webhookReachable: true,
      webhookReturnsJson: true,
      effectiveUser: parsed.effectiveUser || '(tidak dilaporkan — perbarui Code.gs terbaru)',
      targetFolder: parsed.folderName || TARGET_DRIVE_FOLDER,
      targetOwner: TARGET_DRIVE_OWNER,
      excelFilename: parsed.excelFilename || ADMIN_EXCEL_FILENAME,
      detail: 'Koneksi Google Apps Script aktif dan siap menerima file ZIP & catatan Excel.',
    });
  } catch {
    res.json({
      ok: false,
      configured: true,
      urlValid: true,
      webhookReachable: false,
      targetFolder: TARGET_DRIVE_FOLDER,
      targetOwner: TARGET_DRIVE_OWNER,
      detail: 'Tidak dapat menghubungi URL Google Apps Script (timeout atau gangguan jaringan).',
    });
  } finally {
    clearTimeout(timeoutId);
  }
}

export function apiErrorMiddleware(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      res.status(413).json({ error: 'Ukuran berkas yang diunggah melebihi batas maksimal.' });
      return;
    }
    res.status(400).json({ error: 'Gagal menerima berkas unggahan. Silakan coba lagi.' });
    return;
  }
  res.status(400).json({ error: 'Permintaan tidak valid.' });
}

export function createVercelPostApp(
  middlewares: Array<express.RequestHandler>,
  handler: (req: Request, res: Response) => Promise<void>
): express.Express {
  const app = express();
  app.disable('x-powered-by');
  app.post('*', ...middlewares, (req, res) => {
    void handler(req, res);
  });
  app.all('*', (_req, res) => {
    res.status(405).json({ error: 'Metode HTTP tidak diizinkan. Gunakan POST.' });
  });
  app.use(apiErrorMiddleware);
  return app;
}

export function createVercelGetApp(
  handler: (req: Request, res: Response) => Promise<void>
): express.Express {
  const app = express();
  app.disable('x-powered-by');
  app.get('*', (req, res) => {
    void handler(req, res);
  });
  app.all('*', (_req, res) => {
    res.status(405).json({ error: 'Metode HTTP tidak diizinkan. Gunakan GET.' });
  });
  app.use(apiErrorMiddleware);
  return app;
}
