import { HospitalOSService } from '@hospitalos/application';
import { D1DatabaseProvider, type D1DatabaseLike } from '@hospitalos/database';
import { R2StorageProvider, type R2BucketLike } from '@hospitalos/storage';
import { createHospitalOSApp } from './app.js';

export interface CloudflareEnv {
  DB: D1DatabaseLike;
  MEDIA_BUCKET: R2BucketLike;
  JWT_SECRET: string;
}

export default {
  async fetch(request: Request, env: CloudflareEnv): Promise<Response> {
    const db = new D1DatabaseProvider(env.DB);
    const storage = new R2StorageProvider(env.MEDIA_BUCKET, '/api/v1/media/file');
    const service = new HospitalOSService(db, storage, env.JWT_SECRET);
    const app = createHospitalOSApp(service, env.JWT_SECRET);
    return app.fetch(request);
  },
};
