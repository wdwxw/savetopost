import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { buildTestApp } from './helpers/testApp.js';

describe('POST /api/materials — 手动录入', () => {
  it('创建一条只有正文和平台的素材,返回 201 和完整素材对象', async () => {
    const { app } = buildTestApp();

    const res = await request(app)
      .post('/api/materials')
      .field('body', '这是一条随手记的想法')
      .field('platform', '小红书');

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      body: '这是一条随手记的想法',
      platform: '小红书',
      entry_method: 'manual',
      status: 'pending',
      title: null,
      url: null,
      image_path: null,
      tags: [],
    });
    expect(res.body.id).toEqual(expect.any(Number));
    expect(res.body.created_at).toEqual(expect.any(String));
  });

  it('创建时带标题、链接和标签,都正确保存', async () => {
    const { app } = buildTestApp();

    const res = await request(app)
      .post('/api/materials')
      .field('title', '一个不错的选题')
      .field('body', '可以从这个角度切入')
      .field('platform', '知乎')
      .field('url', 'https://zhihu.com/xxx')
      .field('tags', '选题,知乎');

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      title: '一个不错的选题',
      url: 'https://zhihu.com/xxx',
      tags: ['知乎', '选题'],
    });
  });

  it('缺少 body 时返回 400', async () => {
    const { app } = buildTestApp();

    const res = await request(app)
      .post('/api/materials')
      .field('platform', '小红书');

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/body/);
  });

  it('来源平台不受枚举限制', async () => {
    const { app } = buildTestApp();

    const res = await request(app)
      .post('/api/materials')
      .field('body', '内容')
      .field('platform', '任意平台');

    expect(res.status).toBe(201);
    expect(res.body.platform).toBe('任意平台');
  });

  it('不填写来源平台也可以创建素材', async () => {
    const { app } = buildTestApp();

    const res = await request(app).post('/api/materials').field('body', '没有来源平台的内容');

    expect(res.status).toBe(201);
    expect(res.body.platform).toBe('其他');
  });
});
