import { describe, it, expect, vi } from 'vitest';
import request from 'supertest';
import { createDb } from '../src/db/index.js';
import { createApp } from '../src/app.js';

describe('POST /api/materials — API 录入', () => {
  it('JSON 请求识别为 entry_method=api,image_url 会被下载并存成本地路径', async () => {
    const db = createDb(':memory:');
    const downloadImage = vi.fn().mockResolvedValue('/uploads/fake-downloaded.jpg');
    const app = createApp(db, { downloadImage });

    const res = await request(app)
      .post('/api/materials')
      .send({
        body: '脚本推送的一条内容',
        platform: '抖音',
        image_url: 'https://example.com/pic.jpg',
      });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      entry_method: 'api',
      image_path: '/uploads/fake-downloaded.jpg',
    });
    expect(downloadImage).toHaveBeenCalledWith('https://example.com/pic.jpg');
  });

  it('没有 image_url 时不调用下载,image_path 为 null', async () => {
    const db = createDb(':memory:');
    const downloadImage = vi.fn();
    const app = createApp(db, { downloadImage });

    const res = await request(app)
      .post('/api/materials')
      .send({ body: '纯文字', platform: '知乎' });

    expect(res.status).toBe(201);
    expect(res.body.image_path).toBeNull();
    expect(downloadImage).not.toHaveBeenCalled();
  });
});
