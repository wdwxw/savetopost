import { Router } from 'express';
import multer from 'multer';
import path from 'node:path';
import crypto from 'node:crypto';
import { unlink } from 'node:fs/promises';
import {
  createMaterial,
  listMaterials,
  updateMaterial,
  deleteMaterial,
  ValidationError,
} from '../services/materials.js';
import { UnsupportedImageTypeError } from '../services/imageDownload.js';
import { ALLOWED_IMAGE_TYPES } from '../services/imageTypes.js';

const upload = multer({
  storage: multer.diskStorage({
    destination: path.join(process.cwd(), 'public', 'uploads'),
    filename: (req, file, cb) => {
      const ext = ALLOWED_IMAGE_TYPES[file.mimetype] ?? path.extname(file.originalname);
      cb(null, `${crypto.randomUUID()}.${ext}`);
    },
  }),
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_IMAGE_TYPES[file.mimetype]) {
      cb(new ValidationError(`不支持的图片类型: ${file.mimetype}`));
      return;
    }
    cb(null, true);
  },
});

function runUpload(req, res) {
  return new Promise((resolve, reject) => {
    upload.single('image')(req, res, (err) => (err ? reject(err) : resolve()));
  });
}

function respondToError(err, res) {
  if (err instanceof ValidationError || err instanceof UnsupportedImageTypeError) {
    res.status(400).json({ error: err.message });
    return;
  }
  console.error(err);
  res.status(500).json({ error: '服务器内部错误' });
}

export function materialsRouter(db, { downloadImage }) {
  const router = Router();

  router.post('/', async (req, res) => {
    try {
      await runUpload(req, res);

      const isMultipart = req.is('multipart/form-data');
      const entry_method = isMultipart ? 'manual' : 'api';
      const tags = Array.isArray(req.body.tags)
        ? req.body.tags
        : typeof req.body.tags === 'string' && req.body.tags.length > 0
          ? req.body.tags.split(',')
          : [];

      let image_path = req.file ? `/uploads/${req.file.filename}` : null;
      if (!isMultipart && req.body.image_url) {
        image_path = await downloadImage(req.body.image_url);
      }

      const material = createMaterial(db, {
        title: req.body.title || null,
        body: req.body.body,
        url: req.body.url || null,
        image_path,
        platform: req.body.platform,
        entry_method,
        tags,
      });
      res.status(201).json(material);
    } catch (err) {
      respondToError(err, res);
    }
  });

  router.get('/', (req, res) => {
    const materials = listMaterials(db, {
      status: req.query.status,
      platform: req.query.platform,
      tag: req.query.tag,
      q: req.query.q,
      from: req.query.from,
      to: req.query.to,
    });
    res.json(materials);
  });

  router.patch('/:id', (req, res) => {
    try {
      const material = updateMaterial(db, req.params.id, req.body);
      if (!material) {
        res.status(404).json({ error: '素材不存在' });
        return;
      }
      res.json(material);
    } catch (err) {
      respondToError(err, res);
    }
  });

  router.delete('/:id', async (req, res) => {
    const result = deleteMaterial(db, req.params.id);
    if (!result.deleted) {
      res.status(404).json({ error: '素材不存在' });
      return;
    }
    if (result.image_path) {
      const filePath = path.join(process.cwd(), 'public', result.image_path);
      await unlink(filePath).catch(() => {});
    }
    res.status(204).end();
  });

  return router;
}
