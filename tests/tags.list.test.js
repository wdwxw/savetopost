import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { buildTestApp } from './helpers/testApp.js';

describe('GET /api/tags', () => {
  it('返回历史使用过的标签,按名称排序、不重复', async () => {
    const { app } = buildTestApp();

    await request(app)
      .post('/api/materials')
      .field('body', '内容1')
      .field('platform', '小红书')
      .field('tags', '选题,结构');

    await request(app)
      .post('/api/materials')
      .field('body', '内容2')
      .field('platform', '抖音')
      .field('tags', '选题,爆款');

    const res = await request(app).get('/api/tags');

    expect(res.status).toBe(200);
    expect(res.body).toEqual(['爆款', '结构', '选题']);
  });

  it('没有任何素材时返回空数组', async () => {
    const { app } = buildTestApp();
    const res = await request(app).get('/api/tags');
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });
});
