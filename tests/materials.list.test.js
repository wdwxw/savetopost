import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { buildTestApp } from './helpers/testApp.js';

// PATCH /api/materials/:id 属于下一个切片,这里先直接操作 db 造一条"已整理"的
// 数据,避免这批查询测试依赖还没实现的接口。
async function seed(app, db) {
  await request(app)
    .post('/api/materials')
    .field('body', '小红书上看到的选题灵感')
    .field('platform', '小红书')
    .field('tags', '选题');

  await request(app)
    .post('/api/materials')
    .field('body', '抖音上一个爆款结构')
    .field('platform', '抖音')
    .field('tags', '结构,爆款');

  const done = await request(app)
    .post('/api/materials')
    .field('body', '已经整理过的知乎内容')
    .field('platform', '知乎');
  db.prepare('UPDATE materials SET status = ? WHERE id = ?').run('done', done.body.id);
}

describe('GET /api/materials — 查询筛选', () => {
  it('默认只返回待整理的素材', async () => {
    const { app, db } = buildTestApp();
    await seed(app, db);

    const res = await request(app).get('/api/materials');

    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(2);
    expect(res.body.every((m) => m.status === 'pending')).toBe(true);
  });

  it('按 platform 筛选', async () => {
    const { app, db } = buildTestApp();
    await seed(app, db);

    const res = await request(app).get('/api/materials').query({ platform: '抖音' });

    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].platform).toBe('抖音');
  });

  it('按 tag 筛选', async () => {
    const { app, db } = buildTestApp();
    await seed(app, db);

    const res = await request(app).get('/api/materials').query({ tag: '结构' });

    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].tags).toContain('结构');
  });

  it('按关键词全文搜索 body', async () => {
    const { app, db } = buildTestApp();
    await seed(app, db);

    const res = await request(app).get('/api/materials').query({ q: '爆款' });

    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].body).toMatch(/爆款/);
  });

  it('status=all 时返回所有状态', async () => {
    const { app, db } = buildTestApp();
    await seed(app, db);

    const res = await request(app).get('/api/materials').query({ status: 'all' });

    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(3);
  });
});
