import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from '@hono/node-server';
import { HospitalOSService, seedDatabase } from '@hospitalos/application';
import { SQLiteDatabaseProvider } from '@hospitalos/database';
import { LocalStorageProvider } from '@hospitalos/storage';
import { createHospitalOSApp } from './app.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '../../..');
const PORT = Number(process.env.PORT ?? 3001);
const DATA_DIR = path.resolve(process.env.DATA_DIR ?? path.join(REPO_ROOT, 'data'));
const SQLITE_PATH = process.env.SQLITE_PATH
  ? path.resolve(process.env.SQLITE_PATH)
  : path.join(DATA_DIR, 'hospitalos.db');
const STORAGE_PATH = process.env.LOCAL_STORAGE_PATH
  ? path.resolve(process.env.LOCAL_STORAGE_PATH)
  : path.join(DATA_DIR, 'uploads');
const JWT_SECRET = process.env.JWT_SECRET ?? 'hospitalos-dev-secret-change-in-production-min-32-chars';

mkdirSync(path.dirname(SQLITE_PATH), { recursive: true });
mkdirSync(STORAGE_PATH, { recursive: true });

const db = new SQLiteDatabaseProvider(SQLITE_PATH);
await db.migrate();

const storage = new LocalStorageProvider(STORAGE_PATH, '/api/v1/media/file');
const service = new HospitalOSService(db, storage, JWT_SECRET);

if (process.env.SEED_DEFAULT_DATA !== 'false') {
  await seedDatabase(service);
}

const app = createHospitalOSApp(service, JWT_SECRET);

serve(
  {
    fetch: app.fetch,
    port: PORT,
  },
  (info) => {
    console.log(`🏥 HospitalOS API running at http://localhost:${info.port}`);
    console.log(`   Database : SQLite (${SQLITE_PATH})`);
    console.log(`   Storage  : Local (${STORAGE_PATH})`);
  }
);
