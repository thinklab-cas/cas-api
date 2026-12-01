// Khởi động PostgreSQL nhúng (cổng ngẫu nhiên), chạy migration, đặt biến môi trường cho test.
const { execSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

module.exports = async () => {
  const { default: EmbeddedPostgres } = await import('embedded-postgres');
  const port = 55000 + Math.floor(Math.random() * 3000);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cas-test-pg-'));
  const pg = new EmbeddedPostgres({ databaseDir: dir, user: 'cas', password: 'cas_test', port, persistent: false, onLog: () => {}, onError: () => {} });
  await pg.initialise();
  await pg.start();
  await pg.createDatabase('cas_test');
  const url = `postgresql://cas:cas_test@localhost:${port}/cas_test?schema=public`;
  process.env.DATABASE_URL = url;
  execSync('npx prisma migrate deploy', { env: { ...process.env, DATABASE_URL: url }, stdio: 'ignore', cwd: path.join(__dirname, '..') });
  globalThis.__PG__ = pg;
  globalThis.__PGDIR__ = dir;
  process.env.NODE_ENV = 'test';
  process.env.ZALO_MOCK = 'true';
  process.env.THROTTLE_OFF = '1';
  process.env.UPLOAD_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'cas-test-up-'));
  process.env.ASSETS_DIR = path.resolve(__dirname, '../assets');
  process.env.SEED_ADMIN_USERNAME = 'superadmin';
  process.env.SEED_ADMIN_PASSWORD = 'Seed-Admin-Pass1';
};
