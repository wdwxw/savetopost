import { existsSync } from 'node:fs';
import { createDb } from './db/index.js';
import { createApp } from './app.js';

const PORT = process.env.PORT || 3000;
const DEFAULT_DB_PATH = 'data/savetopost.sqlite';
const LEGACY_DB_PATH = 'data/opcwise.sqlite';
const DB_PATH =
  process.env.DB_PATH ||
  (existsSync(DEFAULT_DB_PATH) || !existsSync(LEGACY_DB_PATH) ? DEFAULT_DB_PATH : LEGACY_DB_PATH);

const db = createDb(DB_PATH);
const app = createApp(db);

app.listen(PORT, '0.0.0.0', () => {
  console.log(`saveToPost 服务已启动: http://0.0.0.0:${PORT}`);
});
