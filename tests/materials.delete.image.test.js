import { describe, it, expect, vi, afterEach } from 'vitest';
import request from 'supertest';
import { writeFile, unlink, access } from 'node:fs/promises';
import path from 'node:path';
import { createDb } from '../src/db/index.js';
import { createApp } from '../src/app.js';

const uploadsDir = path.join(process.cwd(), 'public', 'uploads');

describe('DELETE /api/materials/:id — 图片清理', () => {
  const testFile = path.join(uploadsDir, 'delete-test.jpg');

  afterEach(async () => {
    await unlink(testFile).catch(() => {});
  });

  it('删除素材时,连带删除本地的图片文件', async () => {
    await writeFile(testFile, 'fake-image-bytes');

    const db = createDb(':memory:');
    const downloadImage = vi.fn().mockResolvedValue('/uploads/delete-test.jpg');
    const app = createApp(db, { downloadImage });

    const created = await request(app)
      .post('/api/materials')
      .send({ body: '带图片的内容', platform: '小红书', image_url: 'https://x.com/a.jpg' });

    await request(app).delete(`/api/materials/${created.body.id}`);

    await expect(access(testFile)).rejects.toThrow();
  });
});
