import { Router } from 'express';

export function tagsRouter(db) {
  const router = Router();

  router.get('/', (req, res) => {
    const rows = db.prepare('SELECT name FROM tags ORDER BY name').all();
    res.json(rows.map((r) => r.name));
  });

  return router;
}
