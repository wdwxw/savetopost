import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { buildTestApp } from './helpers/testApp.js';

async function createOne(app, overrides = {}) {
  const res = await request(app)
    .post('/api/materials')
    .field('body', overrides.body ?? '原始内容')
    .field('platform', overrides.platform ?? '小红书');
  return res.body;
}

describe('PATCH /api/materials/:id — 编辑/标记', () => {
  it('把 status 从 pending 改为 done', async () => {
    const { app } = buildTestApp();
    const material = await createOne(app);

    const res = await request(app)
      .patch(`/api/materials/${material.id}`)
      .send({ status: 'done' });

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('done');
  });

  it('修改正文、标题和标签', async () => {
    const { app } = buildTestApp();
    const material = await createOne(app);

    const res = await request(app)
      .patch(`/api/materials/${material.id}`)
      .send({ title: '补充的标题', body: '补充完整的内容', tags: ['新标签'] });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      title: '补充的标题',
      body: '补充完整的内容',
      tags: ['新标签'],
    });
  });

  it('updated_at 不早于 created_at', async () => {
    const { app } = buildTestApp();
    const material = await createOne(app);

    const res = await request(app)
      .patch(`/api/materials/${material.id}`)
      .send({ status: 'done' });

    expect(new Date(res.body.updated_at).getTime()).toBeGreaterThanOrEqual(
      new Date(material.created_at).getTime()
    );
  });

  it('id 不存在时返回 404', async () => {
    const { app } = buildTestApp();

    const res = await request(app).patch('/api/materials/999').send({ status: 'done' });

    expect(res.status).toBe(404);
  });

  it('status 传非法值时返回 400', async () => {
    const { app } = buildTestApp();
    const material = await createOne(app);

    const res = await request(app)
      .patch(`/api/materials/${material.id}`)
      .send({ status: '乱写的状态' });

    expect(res.status).toBe(400);
  });
});
