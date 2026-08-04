import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { buildTestApp } from './helpers/testApp.js';

describe('DELETE /api/materials/:id', () => {
  it('删除存在的素材,返回 204,再查询就找不到了', async () => {
    const { app } = buildTestApp();
    const created = await request(app)
      .post('/api/materials')
      .field('body', '要被删除的内容')
      .field('platform', '小红书');

    const res = await request(app).delete(`/api/materials/${created.body.id}`);
    expect(res.status).toBe(204);

    const list = await request(app).get('/api/materials').query({ status: 'all' });
    expect(list.body.find((m) => m.id === created.body.id)).toBeUndefined();
  });

  it('删除后关联的标签关系也被清理(标签本身可以保留复用)', async () => {
    const { app, db } = buildTestApp();
    const created = await request(app)
      .post('/api/materials')
      .field('body', '带标签的内容')
      .field('platform', '小红书')
      .field('tags', '待清理标签');

    await request(app).delete(`/api/materials/${created.body.id}`);

    const link = db
      .prepare('SELECT * FROM material_tags WHERE material_id = ?')
      .get(created.body.id);
    expect(link).toBeUndefined();
  });

  it('id 不存在时返回 404', async () => {
    const { app } = buildTestApp();
    const res = await request(app).delete('/api/materials/999');
    expect(res.status).toBe(404);
  });
});
