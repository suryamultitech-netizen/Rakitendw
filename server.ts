import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  GeminiApiError,
  MAX_PDF_BYTES,
  MAX_PROOF_IMAGE_BYTES,
  parsePdfBufferWithGemini,
  polishCopyServerWithGemini,
  verifyPaymentReceiptBufferWithGemini,
} from './server/gemini.ts';
import type { WebsiteTrack } from './src/types/site.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const TARGET_DRIVE_FOLDER = 'Web studio';
const TARGET_DRIVE_OWNER = 'asva.multicon@gmail.com';
const MAX_ZIP_BYTES = 35 * 1024 * 1024;
const VALID_TRACKS: ReadonlySet<WebsiteTrack> = new Set(['umkm', 'corporate', 'personal']);

function normalizeTrack(value: unknown): WebsiteTrack {
  if (typeof value === 'string' && VALID_TRACKS.has(value as WebsiteTrack)) {
    return value as WebsiteTrack;
  }
  return 'umkm';
}

function parseAllowedAppsScriptUrl(raw: string): URL | null {
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== 'https:') return null;
    if (
      parsed.hostname !== 'script.google.com' &&
      parsed.hostname !== 'script.googleusercontent.com'
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

const pdfUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_PDF_BYTES, files: 1 },
});

const receiptUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_PROOF_IMAGE_BYTES, files: 1 },
});

const zipUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_ZIP_BYTES, files: 1 },
});

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));

  app.post('/api/gemini/parse-pdf', pdfUpload.single('file'), async (req: Request, res: Response) => {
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
  });

  app.post('/api/gemini/polish-copy', async (req: Request, res: Response) => {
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
  });

  app.post(
    '/api/gemini/verify-receipt',
    receiptUpload.single('file'),
    async (req: Request, res: Response) => {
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
  );

  app.post('/api/drive/upload', zipUpload.single('file'), async (req: Request, res: Response) => {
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
        error: `Koneksi otomatis ke Google Drive (${TARGET_DRIVE_FOLDER} / ${TARGET_DRIVE_OWNER}) belum dikonfigurasi. Tambahkan GOOGLE_DRIVE_WEBHOOK_URL di variabel lingkungan agar paket ZIP tersimpan otomatis.`,
      });
      return;
    }

    const allowedUrl = parseAllowedAppsScriptUrl(webhookRaw);
    if (!allowedUrl) {
      res.status(400).json({
        ok: false,
        filename,
        proofFilename,
        folderName: TARGET_DRIVE_FOLDER,
        error:
          'GOOGLE_DRIVE_WEBHOOK_URL tidak valid. Gunakan URL Web App resmi dari script.google.com.',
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
      metadata: {
        ...metadata,
        zipFilename: filename,
        proofFilename,
      },
    };

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30000);

    try {
      const resp = await fetch(allowedUrl.toString(), {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload),
        redirect: 'follow',
        signal: controller.signal,
      });

      const rawText = await resp.text();
      let parsed: { ok?: boolean; fileUrl?: string; error?: string } = {};
      try {
        parsed = JSON.parse(rawText) as { ok?: boolean; fileUrl?: string; error?: string };
      } catch {
        // Non-JSON response
      }

      if (!resp.ok || parsed.ok === false) {
        res.status(502).json({
          ok: false,
          filename,
          proofFilename,
          folderName: TARGET_DRIVE_FOLDER,
          error:
            parsed.error ||
            `Gagal mengunggah berkas ke folder ${TARGET_DRIVE_FOLDER} di Google Drive. Pastikan akses Web App Apps Script disetel ke "Anyone".`,
        });
        return;
      }

      res.json({
        ok: true,
        filename,
        proofFilename,
        folderName: TARGET_DRIVE_FOLDER,
        fileUrl: typeof parsed.fileUrl === 'string' ? parsed.fileUrl : undefined,
      });
    } catch {
      res.status(502).json({
        ok: false,
        filename,
        proofFilename,
        folderName: TARGET_DRIVE_FOLDER,
        error:
          'Terjadi gangguan jaringan saat mengirim file ZIP & bukti pembayaran ke Google Drive.',
      });
    } finally {
      clearTimeout(timeoutId);
    }
  });

  // Handle Multer and body-parser errors cleanly as JSON on /api/*
  app.use('/api', (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        res.status(413).json({ error: 'Ukuran berkas yang diunggah melebihi batas maksimal.' });
        return;
      }
      res.status(400).json({ error: 'Gagal menerima berkas unggahan. Silakan coba lagi.' });
      return;
    }
    res.status(400).json({ error: 'Permintaan tidak valid.' });
  });

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'Endpoint API tidak ditemukan.' });
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
