import express, { type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import {
  GeminiApiError,
  MAX_PDF_BYTES,
  MAX_PROOF_IMAGE_BYTES,
  analyzeWebsiteInspirationWithGemini,
  chatWithRakitenAssistantWithGemini,
  importLinkedInProfileWithGemini,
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
  const language: 'id' | 'en' = req.body?.language === 'en' ? 'en' : 'id';
  try {
    const file = req.file;
    if (!file || !file.buffer) {
      res.status(400).json({
        error:
          language === 'en'
            ? 'Please choose a PDF file first.'
            : 'Silakan pilih file PDF terlebih dahulu.',
      });
      return;
    }
    const track = normalizeTrack(req.body?.track);
    const data = await parsePdfBufferWithGemini(file.buffer, track, language);
    res.json(data);
  } catch (err) {
    const status = err instanceof GeminiApiError ? err.statusCode : 500;
    const message =
      err instanceof Error
        ? err.message
        : language === 'en'
          ? 'Failed to process the PDF document with AI. Please try again.'
          : 'Gagal memproses dokumen PDF dengan AI. Silakan coba lagi.';
    res.status(status).json({ error: message });
  }
}

export async function handlePolishCopy(req: Request, res: Response): Promise<void> {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const language: 'id' | 'en' = body.language === 'en' ? 'en' : 'id';
  try {
    const result = await polishCopyServerWithGemini({
      track: normalizeTrack(body.track),
      name: typeof body.name === 'string' ? body.name : '',
      category: typeof body.category === 'string' ? body.category : '',
      headline: typeof body.headline === 'string' ? body.headline : '',
      shortDescription: typeof body.shortDescription === 'string' ? body.shortDescription : '',
      story: typeof body.story === 'string' ? body.story : '',
      highlights: Array.isArray(body.highlights) ? body.highlights : [],
      language,
    });
    res.json(result);
  } catch (err) {
    const status = err instanceof GeminiApiError ? err.statusCode : 500;
    const message =
      err instanceof Error
        ? err.message
        : language === 'en'
          ? 'Failed to polish copy right now. Please try again.'
          : 'Gagal menyempurnakan kalimat saat ini. Silakan coba lagi.';
    res.status(status).json({ error: message });
  }
}

export async function handleVerifyReceipt(req: Request, res: Response): Promise<void> {
  const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
  const language: 'id' | 'en' = body.language === 'en' ? 'en' : 'id';
  try {
    const file = req.file;
    if (!file || !file.buffer) {
      res.status(400).json({
        error:
          language === 'en'
            ? 'Please choose a payment receipt image first.'
            : 'Silakan pilih gambar bukti pembayaran terlebih dahulu.',
      });
      return;
    }
    const parsedAmount = Number(body.expectedAmount);
    const expectedAmount =
      Number.isFinite(parsedAmount) && parsedAmount > 0 ? Math.round(parsedAmount) : undefined;
    const expectedPlanLabel =
      typeof body.expectedPlanLabel === 'string' ? body.expectedPlanLabel.trim().slice(0, 120) : undefined;
    const clientTimestampIso =
      typeof body.clientTimestampIso === 'string' ? body.clientTimestampIso.trim().slice(0, 64) : undefined;
    const parsedTz = Number(body.clientTzOffsetMinutes);
    const clientTzOffsetMinutes =
      Number.isFinite(parsedTz) && parsedTz >= -840 && parsedTz <= 720 ? Math.round(parsedTz) : undefined;

    const result = await verifyPaymentReceiptBufferWithGemini(file.buffer, {
      expectedAmount,
      expectedPlanLabel,
      clientTimestampIso,
      clientTzOffsetMinutes,
      language,
    });
    res.json(result);
  } catch (err) {
    const status = err instanceof GeminiApiError ? err.statusCode : 500;
    const message =
      err instanceof Error
        ? err.message
        : language === 'en'
          ? 'Failed to verify the payment receipt image right now. Please try again.'
          : 'Gagal memeriksa gambar bukti pembayaran saat ini. Silakan coba lagi.';
    res.status(status).json({ error: message });
  }
}

export async function handleRakitenChat(req: Request, res: Response): Promise<void> {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const language: 'id' | 'en' = body.language === 'en' ? 'en' : 'id';
  try {
    const messages = Array.isArray(body.messages) ? body.messages : [];
    const activeTrack =
      typeof body.activeTrack === 'string' && VALID_TRACKS.has(body.activeTrack as WebsiteTrack)
        ? (body.activeTrack as WebsiteTrack)
        : null;
    const result = await chatWithRakitenAssistantWithGemini(messages, activeTrack, language);
    res.json(result);
  } catch (err) {
    const status = err instanceof GeminiApiError ? err.statusCode : 500;
    const message =
      err instanceof Error
        ? err.message
        : language === 'en'
          ? 'Radha is busy right now. Please try again shortly.'
          : 'Asisten RakitenDW sedang sibuk. Silakan coba beberapa saat lagi.';
    res.status(status).json({ error: message });
  }
}

function isPrivateOrLoopbackIp(ip: string): boolean {
  const cleaned = ip.trim().toLowerCase().replace(/^::ffff:/, '');
  if (!cleaned) return true;
  if (
    cleaned === '127.0.0.1' ||
    cleaned === '::1' ||
    cleaned === 'localhost' ||
    cleaned === '0.0.0.0' ||
    cleaned.startsWith('10.') ||
    cleaned.startsWith('192.168.') ||
    cleaned.startsWith('169.254.') ||
    cleaned.startsWith('fc') ||
    cleaned.startsWith('fd') ||
    cleaned.startsWith('fe80:')
  ) {
    return true;
  }
  const m172 = /^172\.(\d+)\./.exec(cleaned);
  if (m172) {
    const second = Number(m172[1]);
    if (second >= 16 && second <= 31) return true;
  }
  return false;
}

function extractClientPublicIp(req: Request): string | null {
  const xff = req.headers['x-forwarded-for'];
  const rawXff = Array.isArray(xff) ? xff.join(',') : typeof xff === 'string' ? xff : '';
  const candidates = [
    ...rawXff.split(',').map((part) => part.trim()),
    typeof req.headers['cf-connecting-ip'] === 'string' ? req.headers['cf-connecting-ip'].trim() : '',
    typeof req.headers['x-real-ip'] === 'string' ? req.headers['x-real-ip'].trim() : '',
    req.socket?.remoteAddress || '',
  ];

  for (const raw of candidates) {
    const cleaned = raw.replace(/^::ffff:/i, '').trim();
    if (cleaned && !isPrivateOrLoopbackIp(cleaned) && /^[0-9a-fA-F:.]{3,45}$/.test(cleaned)) {
      return cleaned;
    }
  }
  return null;
}

async function lookupCountryByIp(ip: string): Promise<string | null> {
  // Provider 1: ipwho.is (fast HTTPS, no key required)
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2200);
    const resp = await fetch(
      `https://ipwho.is/${encodeURIComponent(ip)}?fields=success,country_code`,
      { signal: controller.signal }
    );
    clearTimeout(timer);
    if (resp.ok) {
      const json = (await resp.json()) as { success?: boolean; country_code?: string };
      if (json.success && typeof json.country_code === 'string' && /^[A-Z]{2}$/i.test(json.country_code)) {
        return json.country_code.toUpperCase();
      }
    }
  } catch {
    // Try secondary provider below
  }

  // Provider 2: ipapi.co country endpoint
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2200);
    const resp = await fetch(`https://ipapi.co/${encodeURIComponent(ip)}/country/`, {
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (resp.ok) {
      const code = (await resp.text()).trim().toUpperCase();
      if (/^[A-Z]{2}$/.test(code)) {
        return code;
      }
    }
  } catch {
    // Fall back gracefully
  }

  return null;
}

export async function handleDetectLocale(req: Request, res: Response): Promise<void> {
  res.setHeader('Cache-Control', 'private, no-store');

  // 1. Check trusted CDN / cloud proxy geolocation headers first (zero latency)
  const headerKeys = [
    'x-vercel-ip-country',
    'cf-ipcountry',
    'x-appengine-country',
    'x-country-code',
    'x-geo-country',
  ];
  for (const key of headerKeys) {
    const raw = req.headers[key];
    const val = (Array.isArray(raw) ? raw[0] : raw || '').trim().toUpperCase();
    if (/^[A-Z]{2}$/.test(val) && val !== 'XX' && val !== 'ZZ' && val !== 'T1') {
      res.json({
        countryCode: val,
        language: val === 'ID' ? 'id' : 'en',
        source: 'header',
      });
      return;
    }
  }

  // 2. Look up user's public IP address
  const clientIp = extractClientPublicIp(req);
  if (clientIp) {
    const countryCode = await lookupCountryByIp(clientIp);
    if (countryCode) {
      res.json({
        countryCode,
        language: countryCode === 'ID' ? 'id' : 'en',
        source: 'ip',
      });
      return;
    }
  }

  // 3. Fallback when running on local/private IP: check Accept-Language header
  const acceptLang = (
    typeof req.headers['accept-language'] === 'string' ? req.headers['accept-language'] : ''
  )
    .toLowerCase()
    .trim();
  const prefersIndonesian = acceptLang.startsWith('id') || acceptLang.startsWith('in');

  res.json({
    countryCode: prefersIndonesian ? 'ID' : null,
    language: prefersIndonesian ? 'id' : 'en',
    source: acceptLang ? 'accept-language' : 'default',
  });
}

export async function handleInspectInspiration(req: Request, res: Response): Promise<void> {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const language: 'id' | 'en' = body.language === 'en' ? 'en' : 'id';
  try {
    const rawUrl = typeof body.url === 'string' ? body.url : '';
    const track = normalizeTrack(body.track);
    const result = await analyzeWebsiteInspirationWithGemini(rawUrl, track, language);
    res.json(result);
  } catch (err) {
    const status = err instanceof GeminiApiError ? err.statusCode : 500;
    const message =
      err instanceof Error
        ? err.message
        : language === 'en'
          ? 'Failed to analyze the inspiration website style. Make sure the URL is valid and try again.'
          : 'Gagal menganalisis gaya website inspirasi. Pastikan alamat website valid dan coba lagi.';
    res.status(status).json({ error: message });
  }
}

export async function handleImportLinkedIn(req: Request, res: Response): Promise<void> {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const language: 'id' | 'en' = body.language === 'en' ? 'en' : 'id';
  try {
    const rawUrl = typeof body.url === 'string' ? body.url : '';
    const profileText = typeof body.profileText === 'string' ? body.profileText : '';
    const result = await importLinkedInProfileWithGemini(rawUrl, profileText, language);
    res.json(result);
  } catch (err) {
    const status = err instanceof GeminiApiError ? err.statusCode : 500;
    const message =
      err instanceof Error
        ? err.message
        : language === 'en'
          ? 'Failed to import LinkedIn profile data. Make sure the LinkedIn URL is valid and try again.'
          : 'Gagal mengambil data profil LinkedIn. Pastikan link LinkedIn benar lalu coba lagi.';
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

function sanitizeUploadFilename(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw
    .trim()
    .replace(/^.*[\\/]/, '')
    .replace(/[\r\n\t\0<>:"|?*]+/g, '')
    .replace(/\.\.+/g, '.')
    .trim()
    .slice(0, 180);
  return cleaned || fallback;
}

function isAllowedGoogleRedirectHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return lower === 'script.google.com' || lower === 'script.googleusercontent.com';
}

function classifyAppsScriptHtmlResponse(
  finalUrl: string,
  httpStatus: number,
  rawText: string
): { code: string; message: string } {
  let finalHost = '';
  try {
    finalHost = new URL(finalUrl).hostname.toLowerCase();
  } catch {
    finalHost = '';
  }

  const plainText = rawText
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const lower = plainText.toLowerCase();

  if (
    finalHost === 'accounts.google.com' ||
    lower.includes('sign in - google accounts') ||
    lower.includes('accounts.google.com')
  ) {
    return {
      code: 'auth_required',
      message: `Web App Apps Script (${TARGET_DRIVE_OWNER}) meminta login Google karena akses belum disetel ke "Anyone". Buka Deploy -> Manage deployments -> ubah "Who has access" menjadi "Anyone", klik Deploy, lalu perbarui GOOGLE_DRIVE_WEBHOOK_URL.`,
    };
  }

  if (
    lower.includes('script function not found: doget') ||
    (plainText.includes('doGet') &&
      (plainText.includes('找不到') || lower.includes('not found') || lower.includes('tidak ditemukan')))
  ) {
    return {
      code: 'missing_doget',
      message:
        'Apps Script yang sedang aktif belum memiliki fungsi doGet (kemungkinan versi lama). Tempel Code.gs terbaru lalu pilih Deploy -> Manage deployments -> Edit -> New version -> Deploy.',
    };
  }

  if (
    lower.includes('script function not found: dopost') ||
    (plainText.includes('doPost') &&
      (plainText.includes('找不到') || lower.includes('not found') || lower.includes('tidak ditemukan')))
  ) {
    return {
      code: 'missing_dopost',
      message:
        'Apps Script tidak memiliki fungsi doPost sehingga tidak bisa menerima file ZIP. Tempel Code.gs terbaru lalu deploy ulang dengan New version.',
    };
  }

  if (
    lower.includes('authorization is required') ||
    lower.includes('you do not have permission') ||
    lower.includes('permission denied')
  ) {
    return {
      code: 'permission_required',
      message: `Izin Google Drive/Spreadsheet di Apps Script (${TARGET_DRIVE_OWNER}) belum disetujui. Buka editor Apps Script, pilih fungsi "setupAuthorize", klik Run, lalu klik Review permissions -> Allow.`,
    };
  }

  if (
    httpStatus === 404 ||
    lower.includes('page not found') ||
    lower.includes('sorry, unable to open the file')
  ) {
    return {
      code: 'deployment_not_found',
      message:
        'URL Web App Apps Script tidak ditemukan atau deployment lama sudah dihapus. Buat deployment baru di Apps Script dan perbarui GOOGLE_DRIVE_WEBHOOK_URL.',
    };
  }

  const titleMatch = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(rawText);
  const titleText = (titleMatch?.[1] || '').replace(/\s+/g, ' ').trim().slice(0, 80);
  const bodyOnly = rawText
    .replace(/<head[\s\S]*?<\/head>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const bodySnippet = bodyOnly.slice(0, 180);
  const hint = bodySnippet || titleText || plainText.slice(0, 140);

  return {
    code: 'html_response',
    message: `Webhook Google Apps Script (${TARGET_DRIVE_OWNER}) mengembalikan halaman HTML bukan JSON (HTTP ${httpStatus}${hint ? ` · ${hint}` : ''}). Pastikan menggunakan URL /exec terbaru dengan "Execute as: Me" dan "Who has access: Anyone".`,
  };
}

async function fetchAppsScriptWithSafeRedirect(
  url: string,
  init: RequestInit,
  signal: AbortSignal
): Promise<{ status: number; ok: boolean; finalUrl: string; text: string }> {
  let currentUrl = url;
  let currentMethod = (init.method || 'GET').toUpperCase();
  const baseHeaders = new Headers(init.headers);
  if (!baseHeaders.has('Accept-Language')) {
    baseHeaders.set('Accept-Language', 'en-US,en;q=0.9');
  }
  let currentHeaders: HeadersInit | undefined = baseHeaders;
  let currentBody = init.body;

  for (let hop = 0; hop < 6; hop += 1) {
    const resp = await fetch(currentUrl, {
      method: currentMethod,
      headers: currentHeaders,
      body: currentBody,
      redirect: 'manual',
      signal,
    });

    if (resp.status >= 300 && resp.status < 400) {
      const location = resp.headers.get('location');
      if (!location) {
        const text = await resp.text();
        return { status: resp.status, ok: resp.ok, finalUrl: currentUrl, text };
      }

      let nextUrlObj: URL;
      try {
        nextUrlObj = new URL(location, currentUrl);
      } catch {
        return {
          status: resp.status,
          ok: false,
          finalUrl: currentUrl,
          text: 'Redirect URL tidak valid dari Google Apps Script.',
        };
      }

      if (nextUrlObj.protocol !== 'https:') {
        return {
          status: resp.status,
          ok: false,
          finalUrl: nextUrlObj.toString(),
          text: 'Redirect non-HTTPS dari Google Apps Script ditolak.',
        };
      }

      // If Apps Script redirects to Google Sign-In, stop immediately and report auth_required clearly
      if (nextUrlObj.hostname.toLowerCase() === 'accounts.google.com') {
        return {
          status: 401,
          ok: false,
          finalUrl: nextUrlObj.toString(),
          text: '<title>Sign in - Google Accounts</title>',
        };
      }

      if (!isAllowedGoogleRedirectHost(nextUrlObj.hostname)) {
        return {
          status: 502,
          ok: false,
          finalUrl: nextUrlObj.toString(),
          text: `Redirect ke host tidak dikenal (${nextUrlObj.hostname}) ditolak.`,
        };
      }

      // Per HTTP/Apps Script convention: 301/302/303 after POST becomes GET to script.googleusercontent.com/macros/echo
      if (resp.status === 301 || resp.status === 302 || resp.status === 303) {
        currentMethod = 'GET';
        currentHeaders = { 'Accept-Language': 'en-US,en;q=0.9' };
        currentBody = undefined;
      }
      currentUrl = nextUrlObj.toString();
      continue;
    }

    const text = await resp.text();
    return { status: resp.status, ok: resp.ok, finalUrl: currentUrl, text };
  }

  return {
    status: 508,
    ok: false,
    finalUrl: currentUrl,
    text: 'Terlalu banyak pengalihan (redirect) dari Google Apps Script.',
  };
}

export async function handleDriveUpload(req: Request, res: Response): Promise<void> {
  const filename = sanitizeUploadFilename(req.body?.filename, 'website-package.zip');
  const proofFilename = sanitizeUploadFilename(req.body?.proofFilename, 'bukti-pembayaran.jpg');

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
  const timeoutId = setTimeout(() => controller.abort(), 55000);

  try {
    const resp = await fetchAppsScriptWithSafeRedirect(
      allowedUrl.toString(),
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json;charset=utf-8' },
        body: JSON.stringify(payload),
      },
      controller.signal
    );

    const rawText = resp.text;
    let parsed: {
      ok?: boolean;
      success?: boolean;
      status?: string;
      fileId?: string;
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
        success?: boolean;
        status?: string;
        fileId?: string;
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

    const isSuccessPayload = Boolean(
      parsed &&
        (parsed.ok === true ||
          parsed.success === true ||
          parsed.status === 'ok' ||
          parsed.status === 'success' ||
          (typeof parsed.fileId === 'string' && parsed.fileId.length > 0))
    );

    if (!resp.ok || !isSuccessPayload) {
      const looksLikeHtml = /^\s*<!doctype html|^\s*<html|^\s*<title/i.test(rawText);
      const htmlDiag = looksLikeHtml
        ? classifyAppsScriptHtmlResponse(resp.finalUrl, resp.status, rawText)
        : null;
      const fallbackError =
        htmlDiag?.message ||
        `Gagal mengunggah berkas ke folder ${TARGET_DRIVE_FOLDER} (${TARGET_DRIVE_OWNER}) (HTTP ${resp.status}). Pastikan Web App Apps Script sudah di-deploy di akun ${TARGET_DRIVE_OWNER} dengan akses "Anyone".`;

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
      fileUrl: typeof parsed?.fileUrl === 'string' ? parsed.fileUrl : undefined,
      spreadsheetUpdated: parsed?.spreadsheetUpdated === true,
      excelFilename:
        typeof parsed?.excelFilename === 'string' ? parsed.excelFilename : ADMIN_EXCEL_FILENAME,
      spreadsheetUrl:
        typeof parsed?.spreadsheetUrl === 'string' ? parsed.spreadsheetUrl : undefined,
      spreadsheetError:
        typeof parsed?.spreadsheetError === 'string' ? parsed.spreadsheetError : undefined,
    });
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    res.status(502).json({
      ok: false,
      filename,
      proofFilename,
      folderName: TARGET_DRIVE_FOLDER,
      error: isAbort
        ? 'Waktu unggah ke Google Drive habis (timeout). Kemungkinan ukuran file ZIP terlalu besar atau Apps Script sedang lambat — silakan unduh file ZIP atau coba kirim ulang.'
        : 'Terjadi gangguan jaringan saat mengirim file ZIP & catatan admin ke Google Drive.',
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
    const resp = await fetchAppsScriptWithSafeRedirect(
      allowedUrl.toString(),
      { method: 'GET' },
      controller.signal
    );
    const rawText = resp.text;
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
      const looksLikeHtml = /^\s*<!doctype html|^\s*<html|^\s*<title/i.test(rawText);
      const htmlDiag = looksLikeHtml
        ? classifyAppsScriptHtmlResponse(resp.finalUrl, resp.status, rawText)
        : null;

      // Safe zero-write dry-run POST probe when doGet is absent (legacy deployment)
      let postProbe: Record<string, unknown> | undefined;
      if (htmlDiag?.code === 'missing_doget') {
        try {
          const probeResp = await fetchAppsScriptWithSafeRedirect(
            allowedUrl.toString(),
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json;charset=utf-8' },
              body: JSON.stringify({ dryRun: true }),
            },
            controller.signal
          );
          let probeJson: Record<string, unknown> | null = null;
          try {
            probeJson = JSON.parse(probeResp.text) as Record<string, unknown>;
          } catch {
            probeJson = null;
          }
          const probeLooksHtml = /^\s*<!doctype html|^\s*<html|^\s*<title/i.test(probeResp.text);
          const probeDiag = probeLooksHtml
            ? classifyAppsScriptHtmlResponse(probeResp.finalUrl, probeResp.status, probeResp.text)
            : null;
          postProbe = {
            httpStatus: probeResp.status,
            returnsJson: Boolean(probeJson),
            jsonError: typeof probeJson?.error === 'string' ? probeJson.error : undefined,
            errorCode: probeDiag?.code,
            detail: probeDiag?.message,
          };
        } catch {
          postProbe = { error: 'Gagal menghubungi doPost.' };
        }
      }

      res.json({
        ok: false,
        configured: true,
        urlValid: true,
        webhookReachable: true,
        webhookReturnsJson: false,
        httpStatus: resp.status,
        errorCode: htmlDiag?.code || 'invalid_response',
        postProbe,
        targetFolder: TARGET_DRIVE_FOLDER,
        targetOwner: TARGET_DRIVE_OWNER,
        detail:
          htmlDiag?.message ||
          `Apps Script mengembalikan respons tidak valid (HTTP ${resp.status}). Pastikan Code.gs terbaru sudah di-deploy.`,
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
