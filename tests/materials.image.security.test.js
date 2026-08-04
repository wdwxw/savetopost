import { describe, it, expect, vi, afterEach } from 'vitest';
import request from 'supertest';
import { createDb } from '../src/db/index.js';
import { createApp } from '../src/app.js';

describe('图片内容类型校验', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('API 录入:image_url 指向的内容不是允许的图片类型(比如 svg)时返回 400,不创建素材', async () => {
    const db = createDb(':memory:');
    const app = createApp(db); // 用真实的 downloadImage,只 mock 全局 fetch

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        headers: new Map([['content-type', 'image/svg+xml']]),
        arrayBuffer: async () => new ArrayBuffer(8),
      })
    );

    const res = await request(app)
      .post('/api/materials')
      .send({ body: '内容', platform: '小红书', image_url: 'https://x.com/a.svg' });

    expect(res.status).toBe(400);

    const list = await request(app).get('/api/materials').query({ status: 'all' });
    expect(list.body).toHaveLength(0);

    vi.unstubAllGlobals();
  });

  it('手动录入:上传非图片文件(比如 .html)时返回 400', async () => {
    const db = createDb(':memory:');
    const app = createApp(db);

    const res = await request(app)
      .post('/api/materials')
      .field('body', '内容')
      .field('platform', '小红书')
      .attach('image', Buffer.from('<script>alert(1)</script>'), {
        filename: 'evil.html',
        contentType: 'text/html',
      });

    expect(res.status).toBe(400);
  });
});
