const PLATFORMS = [
  '抖音', '小红书', '微博', 'B站', '公众号',
  '推特', '百度贴吧', '知乎', '皮皮虾', '其他',
];
const DEFAULT_PLATFORM = '其他';

function serializeMaterial(db, row) {
  const tags = db
    .prepare(
      `SELECT t.name FROM tags t
       JOIN material_tags mt ON mt.tag_id = t.id
       WHERE mt.material_id = ?
       ORDER BY t.sort_order, t.name COLLATE NOCASE`
    )
    .all(row.id)
    .map((t) => t.name);

  return {
    id: row.id,
    title: row.title,
    body: row.body,
    url: row.url,
    image_path: row.image_path,
    platform: row.platform,
    entry_method: row.entry_method,
    status: row.status,
    owner: row.owner,
    created_at: row.created_at,
    updated_at: row.updated_at,
    tags,
  };
}

function upsertTags(db, names) {
  const ids = [];
  const hasCustomOrder = Boolean(
    db.prepare('SELECT 1 FROM tags WHERE sort_order != 0 LIMIT 1').get()
  );
  const insert = hasCustomOrder
    ? db.prepare(
        `INSERT OR IGNORE INTO tags (name, sort_order)
         VALUES (?, COALESCE((SELECT MAX(sort_order) + 1 FROM tags), 0))`
      )
    : db.prepare('INSERT OR IGNORE INTO tags (name) VALUES (?)');
  const select = db.prepare('SELECT id FROM tags WHERE name = ?');
  for (const raw of names ?? []) {
    const name = raw.trim();
    if (!name) continue;
    insert.run(name);
    ids.push(select.get(name).id);
  }
  return ids;
}

export function createMaterial(db, data) {
  if (!data.body || !data.body.trim()) {
    throw new ValidationError('body 不能为空');
  }
  // 快速笔记不要求来源平台；如果调用方仍传入平台名称，也不再限制取值。
  const platform = data.platform || DEFAULT_PLATFORM;

  const result = db
    .prepare(
      `INSERT INTO materials (title, body, url, image_path, platform, entry_method, owner)
       VALUES (@title, @body, @url, @image_path, @platform, @entry_method, @owner)`
    )
    .run({
      title: data.title ?? null,
      body: data.body,
      url: data.url ?? null,
      image_path: data.image_path ?? null,
      platform,
      entry_method: data.entry_method,
      owner: 'default',
    });

  const tagIds = upsertTags(db, data.tags);
  const linkTag = db.prepare(
    'INSERT OR IGNORE INTO material_tags (material_id, tag_id) VALUES (?, ?)'
  );
  for (const tagId of tagIds) linkTag.run(result.lastInsertRowid, tagId);

  const row = db
    .prepare('SELECT * FROM materials WHERE id = ?')
    .get(result.lastInsertRowid);

  return serializeMaterial(db, row);
}

const STATUSES = ['pending', 'done'];

export function getMaterial(db, id) {
  const row = db.prepare('SELECT * FROM materials WHERE id = ?').get(id);
  return row ? serializeMaterial(db, row) : null;
}

export function updateMaterial(db, id, data) {
  const existing = db.prepare('SELECT * FROM materials WHERE id = ?').get(id);
  if (!existing) return null;

  if (data.status !== undefined && !STATUSES.includes(data.status)) {
    throw new ValidationError(`status 必须是以下之一: ${STATUSES.join(', ')}`);
  }
  if (data.body !== undefined && !data.body.trim()) {
    throw new ValidationError('body 不能为空');
  }

  const fields = ['title', 'body', 'url', 'image_path', 'platform', 'status'];
  const updates = {};
  for (const field of fields) {
    if (data[field] !== undefined) updates[field] = data[field];
  }

  if (Object.keys(updates).length > 0) {
    const setClause = Object.keys(updates)
      .map((f) => `${f} = @${f}`)
      .join(', ');
    db.prepare(
      `UPDATE materials SET ${setClause}, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = @id`
    ).run({ ...updates, id });
  }

  if (data.tags !== undefined) {
    db.prepare('DELETE FROM material_tags WHERE material_id = ?').run(id);
    const tagIds = upsertTags(db, data.tags);
    const linkTag = db.prepare(
      'INSERT OR IGNORE INTO material_tags (material_id, tag_id) VALUES (?, ?)'
    );
    for (const tagId of tagIds) linkTag.run(id, tagId);
  }

  return getMaterial(db, id);
}

export function deleteMaterial(db, id) {
  const existing = db.prepare('SELECT image_path FROM materials WHERE id = ?').get(id);
  if (!existing) return { deleted: false, image_path: null };
  db.prepare('DELETE FROM materials WHERE id = ?').run(id);
  return { deleted: true, image_path: existing.image_path };
}

export function listMaterials(db, filters = {}) {
  const status = filters.status ?? 'pending';
  const conditions = [];
  const params = {};

  if (status !== 'all') {
    conditions.push('m.status = @status');
    params.status = status;
  }
  if (filters.platform) {
    conditions.push('m.platform = @platform');
    params.platform = filters.platform;
  }
  if (filters.q) {
    conditions.push('(m.body LIKE @q OR m.title LIKE @q)');
    params.q = `%${filters.q}%`;
  }
  if (filters.from) {
    conditions.push('m.created_at >= @from');
    params.from = filters.from;
  }
  if (filters.to) {
    conditions.push('m.created_at <= @to');
    params.to = filters.to;
  }
  if (filters.tag) {
    conditions.push(
      `m.id IN (SELECT mt.material_id FROM material_tags mt
                 JOIN tags t ON t.id = mt.tag_id WHERE t.name = @tag)`
    );
    params.tag = filters.tag;
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = db
    .prepare(`SELECT m.* FROM materials m ${where} ORDER BY m.created_at DESC`)
    .all(params);

  return rows.map((row) => serializeMaterial(db, row));
}

export class ValidationError extends Error {}

export { PLATFORMS, serializeMaterial };
