import { HospitalOSService, seedDatabase } from '@hospitalos/application';
import { D1DatabaseProvider, SCHEMA_VERSION, type D1DatabaseLike } from '@hospitalos/database';
import { R2StorageProvider, type R2BucketLike } from '@hospitalos/storage';
import { createHospitalOSApp } from './app.js';

export interface CloudflareEnv {
  DB: D1DatabaseLike;
  MEDIA_BUCKET: R2BucketLike;
  JWT_SECRET: string;
  SEED_DEFAULT_DATA?: string;
}

let initPromise: Promise<void> | null = null;

async function ensureDatabaseReady(
  db: D1DatabaseProvider,
  service: HospitalOSService,
  shouldSeed: boolean
): Promise<void> {
  let migrated = false;
  try {
    const existing = await db.queryOne<{ version: string }>(
      'SELECT version FROM schema_migrations WHERE version = ? LIMIT 1',
      [SCHEMA_VERSION]
    );
    migrated = Boolean(existing);
  } catch {
    migrated = false;
  }

  if (!migrated) {
    await db.migrate();
  }

  if (shouldSeed) {
    await seedDatabase(service);
  }
}

export default {
  async fetch(request: Request, env: CloudflareEnv): Promise<Response> {
    const jwtSecret = env.JWT_SECRET;
    if (!jwtSecret) {
      return new Response(
        JSON.stringify({
          error: {
            code: 'CONFIG_ERROR',
            message: 'JWT_SECRET Worker secret is not configured.',
          },
        }),
        { status: 500, headers: { 'content-type': 'application/json' } }
      );
    }

    const db = new D1DatabaseProvider(env.DB);
    const storage = new R2StorageProvider(env.MEDIA_BUCKET, '/api/v1/media/file');
    const service = new HospitalOSService(db, storage, jwtSecret);

    if (!initPromise) {
      initPromise = ensureDatabaseReady(
        db,
        service,
        env.SEED_DEFAULT_DATA !== 'false'
      ).catch((err) => {
        initPromise = null;
        throw err;
      });
    }
    await initPromise;

    const app = createHospitalOSApp(service, jwtSecret);
    return app.fetch(request);
  },
};
