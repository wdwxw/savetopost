import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { buildTestApp } from './helpers/testApp.js';

describe('标签管理 API', () => {
  it('支持新增、重命名、排序和删除标签', async () => {
    const { app } = buildTestApp();

    await request(app)
      .post('/api/materials')
      .field('body', '带标签的内容')
      .field('platform', '其他')
      .field('tags', '灵感,选题');

    const created = await request(app).post('/api/tags').send({ name: '结构' });
    expect(created.status).toBe(201);

    let manage = await request(app).get('/api/tags/manage');
    expect(manage.body.map((tag) => tag.name)).toEqual(['灵感', '选题', '结构']);
    expect(manage.body.find((tag) => tag.name === '灵感').usage).toBe(1);

    const inspiration = manage.body.find((tag) => tag.name === '灵感');
    const topic = manage.body.find((tag) => tag.name === '选题');
    const structure = manage.body.find((tag) => tag.name === '结构');

    const renamed = await request(app)
      .patch(`/api/tags/${structure.id}`)
      .send({ name: '内容结构' });
    expect(renamed.status).toBe(200);
    expect(renamed.body.name).toBe('内容结构');

    const ordered = await request(app)
      .put('/api/tags/order')
      .send({ ids: [structure.id, topic.id, inspiration.id] });
    expect(ordered.status).toBe(200);
    manage = await request(app).get('/api/tags/manage');
    expect(manage.body.map((tag) => tag.id)).toEqual([structure.id, topic.id, inspiration.id]);

    const deleted = await request(app).delete(`/api/tags/${topic.id}`);
    expect(deleted.status).toBe(204);
    const tags = await request(app).get('/api/tags');
    expect(tags.body).toEqual(['内容结构', '灵感']);
  });
});
