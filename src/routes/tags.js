import { Router } from 'express';

function normalizeName(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function serializeTag(db, row) {
  const usage = db
    .prepare('SELECT COUNT(*) AS count FROM material_tags WHERE tag_id = ?')
    .get(row.id).count;

  return {
    id: row.id,
    name: row.name,
    usage: Number(usage),
    sort_order: row.sort_order,
  };
}

function getTag(db, id) {
  return db.prepare('SELECT id, name, sort_order FROM tags WHERE id = ?').get(id);
}

function findTagByName(db, name) {
  return db.prepare('SELECT id, name, sort_order FROM tags WHERE name = ?').get(name);
}

function validateName(name, res) {
  if (!name) {
    res.status(400).json({ error: '标签名称不能为空' });
    return false;
  }
  return true;
}

export function tagsRouter(db) {
  const router = Router();

  // 保持原有轻量响应格式，供添加页和列表筛选使用。
  router.get('/', (req, res) => {
    const rows = db
      .prepare('SELECT name FROM tags ORDER BY sort_order, name COLLATE NOCASE')
      .all();
    res.json(rows.map((row) => row.name));
  });

  // 标签管理页需要 id、使用次数和当前排序。
  router.get('/manage', (req, res) => {
    const rows = db
      .prepare(
        `SELECT t.id, t.name, t.sort_order, COUNT(mt.material_id) AS usage
         FROM tags t
         LEFT JOIN material_tags mt ON mt.tag_id = t.id
         GROUP BY t.id
         ORDER BY t.sort_order, t.name COLLATE NOCASE`
      )
      .all()
      .map((row) => ({ ...row, usage: Number(row.usage) }));
    res.json(rows);
  });

  router.post('/', (req, res) => {
    const name = normalizeName(req.body?.name);
    if (!validateName(name, res)) return;

    const existing = findTagByName(db, name);
    if (existing) {
      res.json(serializeTag(db, existing));
      return;
    }

    const result = db
      .prepare(
        `INSERT INTO tags (name, sort_order)
         VALUES (?, COALESCE((SELECT MAX(sort_order) + 1 FROM tags), 0))`
      )
      .run(name);
    res.status(201).json(serializeTag(db, getTag(db, result.lastInsertRowid)));
  });

  // 必须放在 /:id 之前，避免被动态路由匹配。
  router.put('/order', (req, res) => {
    const ids = req.body?.ids;
    if (!Array.isArray(ids) || ids.some((id) => !Number.isInteger(Number(id)))) {
      res.status(400).json({ error: 'ids 必须是标签 id 数组' });
      return;
    }

    const normalizedIds = ids.map(Number);
    const existingIds = db
      .prepare('SELECT id FROM tags ORDER BY id')
      .all()
      .map((row) => row.id);
    const sameIds =
      normalizedIds.length === existingIds.length &&
      new Set(normalizedIds).size === existingIds.length &&
      existingIds.every((id) => normalizedIds.includes(id));

    if (!sameIds) {
      res.status(400).json({ error: 'ids 必须完整包含所有标签且不能重复' });
      return;
    }

    const update = db.prepare('UPDATE tags SET sort_order = ? WHERE id = ?');
    db.transaction(() => {
      normalizedIds.forEach((id, index) => update.run(index, id));
    })();
    res.json({ ok: true });
  });

  router.patch('/:id', (req, res) => {
    const tag = getTag(db, req.params.id);
    if (!tag) {
      res.status(404).json({ error: '标签不存在' });
      return;
    }

    const name = normalizeName(req.body?.name);
    if (!validateName(name, res)) return;

    const existing = findTagByName(db, name);
    if (existing && existing.id !== tag.id) {
      res.status(400).json({ error: '标签名称已存在' });
      return;
    }

    db.prepare('UPDATE tags SET name = ? WHERE id = ?').run(name, tag.id);
    res.json(serializeTag(db, getTag(db, tag.id)));
  });

  router.delete('/:id', (req, res) => {
    const tag = getTag(db, req.params.id);
    if (!tag) {
      res.status(404).json({ error: '标签不存在' });
      return;
    }

    db.prepare('DELETE FROM tags WHERE id = ?').run(tag.id);
    res.status(204).end();
  });

  return router;
}
