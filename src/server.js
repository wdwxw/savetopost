import { createDb } from './db/index.js';
import { createApp } from './app.js';

const PORT = process.env.PORT || 3000;
const DB_PATH = process.env.DB_PATH || 'data/opcwise.sqlite';

const db = createDb(DB_PATH);
const app = createApp(db);

app.listen(PORT, '0.0.0.0', () => {
  console.log(`opcWise 服务已启动: http://0.0.0.0:${PORT}`);
});
