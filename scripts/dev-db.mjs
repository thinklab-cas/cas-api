// PostgreSQL 16 nhúng cho phát triển/kiểm thử cục bộ (khi máy không có Docker/PostgreSQL).
// Chạy: npm run dev:db  → giữ tiến trình này chạy, DATABASE_URL in ra bên dưới.
import EmbeddedPostgres from 'embedded-postgres';
import fs from 'node:fs';
import path from 'node:path';

const port = Number(process.env.DEV_DB_PORT ?? 54329);
const dir = path.resolve(process.env.DEV_DB_DIR ?? './.local-pg');
const db = process.env.DEV_DB_NAME ?? 'cas';
const pg = new EmbeddedPostgres({ databaseDir: dir, user: 'cas', password: 'cas_dev_password', port, persistent: true, onLog: () => {}, onError: (e) => console.error(String(e)) });
const fresh = !fs.existsSync(path.join(dir, 'PG_VERSION'));
if (fresh) await pg.initialise();
await pg.start();
if (fresh) await pg.createDatabase(db);
console.log(`\nPostgreSQL nhúng đang chạy.\nDATABASE_URL=postgresql://cas:cas_dev_password@localhost:${port}/${db}?schema=public\nNhấn Ctrl+C để dừng.`);
const stop = async () => { await pg.stop(); process.exit(0); };
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
setInterval(() => {}, 1 << 30);
