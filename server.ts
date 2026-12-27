import dotenv from 'dotenv';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { processProcurementChat } from './server/chatHandler.ts';
import type { ChatHandlerInput } from './server/chatHandler.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '256kb' }));

  app.post('/api/chat', async (req: Request, res: Response) => {
    try {
      const result = await processProcurementChat(req.body as ChatHandlerInput);
      res.status(result.status).json(result.body);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error('Unhandled /api/chat error:', msg);
      res.status(500).json({
        error: 'INTERNAL_SERVER_ERROR',
        message: 'حدث خطأ داخلي في الخادم أثناء معالجة الطلب.',
        details: msg.slice(0, 400),
      });
    }
  });

  app.all('/api/chat', (_req: Request, res: Response) => {
    res.setHeader('Allow', 'POST');
    res.status(405).json({
      error: 'METHOD_NOT_ALLOWED',
      message: 'الطريقة غير مدعومة. يرجى استخدام POST.',
    });
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  if (!IS_PRODUCTION) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    const indexHtml = path.join(distDir, 'index.html');
    app.use(express.static(distDir));
    app.get(/^(?!\/api(?:\/|$)).*/, (_req: Request, res: Response) => {
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Local Supply Tracker server running on http://localhost:${PORT}`);
  });
}

void startServer();
