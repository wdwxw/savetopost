import express from 'express';
import path from 'node:path';
import { materialsRouter } from './routes/materials.js';
import { tagsRouter } from './routes/tags.js';
import { downloadImage as defaultDownloadImage } from './services/imageDownload.js';
import { PLATFORMS } from './services/materials.js';

export function createApp(db, { downloadImage = defaultDownloadImage } = {}) {
  const app = express();
  app.use(express.json());
  app.use('/uploads', express.static(path.join(process.cwd(), 'public', 'uploads')));
  app.use(express.static(path.join(process.cwd(), 'public')));

  app.use('/api/materials', materialsRouter(db, { downloadImage }));
  app.use('/api/tags', tagsRouter(db));
  app.get('/api/platforms', (req, res) => res.json(PLATFORMS));

  return app;
}
