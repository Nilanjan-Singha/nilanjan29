import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import cors from 'cors';
import compression from 'compression';
import express, { type NextFunction, type Request, type Response } from 'express';
import { prisma } from './db';
import { cmsRouter } from './routes/cms';
import { gifsRouter } from './routes/gifs';
import { linkPreviewRouter } from './routes/linkPreview';
import { uploadsRouter } from './routes/uploads';
import { isBucketConfigured } from './storage';

const app = express();
const port = Number(process.env.PORT) || 4000;

app.use(compression());
app.use(cors());
app.use(express.json({ limit: '25mb' }));

app.get('/api/health', async (_req, res) => {
  let dbConnected = false;
  try {
    await prisma.$queryRaw`SELECT 1`;
    dbConnected = true;
  } catch {
    dbConnected = false;
  }

  res.json({
    ok: dbConnected,
    database: dbConnected ? 'connected' : 'disconnected',
    bucketConfigured: isBucketConfigured(),
  });
});

app.use('/api', cmsRouter);
app.use('/api', uploadsRouter);
app.use('/api', linkPreviewRouter);
app.use('/api', gifsRouter);

const distDir = path.resolve(process.cwd(), 'dist');
const distIndex = path.join(distDir, 'index.html');
if (fs.existsSync(distIndex)) {
  app.use(
    '/assets',
    express.static(path.join(distDir, 'assets'), {
      maxAge: '1y',
      immutable: true,
    })
  );
  app.use(
    express.static(distDir, {
      maxAge: '1h',
      index: false,
    })
  );
  app.get(/^(?!\/api(?:\/|$)).*/, (_req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(distIndex);
  });
}

app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error('[API Error]', err);
  res.status(500).json({ error: err.message || 'Internal server error' });
});

app.listen(port, '0.0.0.0', () => {
  console.log(`Portfolio server listening on http://0.0.0.0:${port}`);
});
