import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  apiErrorMiddleware,
  handleDetectLocale,
  handleDriveStatus,
  handleDriveUpload,
  handleImportLinkedIn,
  handleInspectInspiration,
  handleParsePdf,
  handlePolishCopy,
  handleRakitenChat,
  handleVerifyReceipt,
  pdfUpload,
  receiptUpload,
  zipUpload,
} from './server/handlers.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/locale', handleDetectLocale);
  app.post('/api/gemini/parse-pdf', pdfUpload.single('file'), handleParsePdf);
  app.post('/api/gemini/polish-copy', handlePolishCopy);
  app.post('/api/gemini/verify-receipt', receiptUpload.single('file'), handleVerifyReceipt);
  app.post('/api/gemini/chat', handleRakitenChat);
  app.post('/api/gemini/inspect-inspiration', handleInspectInspiration);
  app.post('/api/gemini/import-linkedin', handleImportLinkedIn);
  app.get('/api/drive/status', handleDriveStatus);
  app.post('/api/drive/upload', zipUpload.single('file'), handleDriveUpload);

  app.use('/api', apiErrorMiddleware);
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
