import { createDb } from '../../src/db/index.js';
import { createApp } from '../../src/app.js';

export function buildTestApp() {
  const db = createDb(':memory:');
  const app = createApp(db);
  return { db, app };
}
