import { describe, it, expect, vi } from 'vitest';
import request from 'supertest';
import { createDb } from '../src/db/index.js';
import { createApp } from '../src/app.js';

describe('POST /api/materials — 图片下载失败时不应该让进程崩溃', () => {
  it('downloadImage 抛出异常时返回 500,而不是让请求挂起或崩溃进程', async () => {
    const db = createDb(':memory:');
    const downloadImage = vi.fn().mockRejectedValue(new Error('下载图片失败: 503'));
    const app = createApp(db, { downloadImage });

    const res = await request(app)
      .post('/api/materials')
      .send({ body: '内容', platform: '抖音', image_url: 'https://example.com/a.jpg' });

    expect(res.status).toBe(500);
    expect(res.body.error).toBeTruthy();
  });
});
