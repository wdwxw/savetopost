import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { buildTestApp } from './helpers/testApp.js';

describe('GET /api/platforms', () => {
  it('返回后端支持的平台枚举列表', async () => {
    const { app } = buildTestApp();
    const res = await request(app).get('/api/platforms');

    expect(res.status).toBe(200);
    expect(res.body).toEqual([
      '抖音', '小红书', '微博', 'B站', '公众号',
      '推特', '百度贴吧', '知乎', '皮皮虾', '其他',
    ]);
  });
});
