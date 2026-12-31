import { mkdir, readFile, stat, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { generateId, ValidationError } from '@hospitalos/domain';
import {
  ALLOWED_MIME_TYPES,
  MAX_UPLOAD_BYTES,
  buildObjectKey,
  sha256Hex,
  type StorageOptions,
  type StorageProvider,
  type StoredObject,
  type StoredObjectMetadata,
} from './interfaces.js';

export class LocalStorageProvider implements StorageProvider {
  readonly providerName = 'local' as const;

  constructor(
    private readonly rootDir: string,
    private readonly publicBaseUrl = '/api/v1/media/file'
  ) {}

  private resolveSafePath(key: string): string {
    const resolved = path.resolve(this.rootDir, key);
    const root = path.resolve(this.rootDir);
    if (!resolved.startsWith(root + path.sep) && resolved !== root) {
      throw new ValidationError('Invalid storage key');
    }
    return resolved;
  }

  async upload(data: Uint8Array, options: StorageOptions): Promise<StoredObject> {
    if (!ALLOWED_MIME_TYPES.has(options.mimeType)) {
      throw new ValidationError(`Unsupported file type: ${options.mimeType}`);
    }
    if (data.byteLength > MAX_UPLOAD_BYTES) {
      throw new ValidationError('File exceeds maximum allowed size of 10MB');
    }
    const key = buildObjectKey(options, generateId());
    const fullPath = this.resolveSafePath(key);
    await mkdir(path.dirname(fullPath), { recursive: true });
    await writeFile(fullPath, data);
    await writeFile(`${fullPath}.meta.json`, JSON.stringify({ mimeType: options.mimeType, visibility: options.visibility }));
    const checksumSha256 = await sha256Hex(data);
    return {
      key,
      sizeBytes: data.byteLength,
      checksumSha256,
      mimeType: options.mimeType,
      url: await this.getUrl(key),
      provider: 'local',
    };
  }

  async read(key: string): Promise<{ data: Uint8Array; mimeType: string } | null> {
    const fullPath = this.resolveSafePath(key);
    try {
      const buf = await readFile(fullPath);
      let mimeType = 'application/octet-stream';
      try {
        const meta = JSON.parse(await readFile(`${fullPath}.meta.json`, 'utf8')) as { mimeType?: string };
        if (meta.mimeType) mimeType = meta.mimeType;
      } catch {
        // ignore missing meta
      }
      return { data: new Uint8Array(buf), mimeType };
    } catch {
      return null;
    }
  }

  async delete(key: string): Promise<void> {
    const fullPath = this.resolveSafePath(key);
    try {
      await unlink(fullPath);
      await unlink(`${fullPath}.meta.json`).catch(() => undefined);
    } catch {
      // ignore missing file
    }
  }

  async getMetadata(key: string): Promise<StoredObjectMetadata | null> {
    const fullPath = this.resolveSafePath(key);
    try {
      const info = await stat(fullPath);
      let mimeType = 'application/octet-stream';
      let visibility: 'public' | 'private' = key.includes('/private/') ? 'private' : 'public';
      try {
        const meta = JSON.parse(await readFile(`${fullPath}.meta.json`, 'utf8')) as { mimeType?: string; visibility?: 'public' | 'private' };
        if (meta.mimeType) mimeType = meta.mimeType;
        if (meta.visibility) visibility = meta.visibility;
      } catch {
        // default metadata
      }
      return { key, sizeBytes: info.size, mimeType, visibility };
    } catch {
      return null;
    }
  }

  async getUrl(key: string): Promise<string> {
    return `${this.publicBaseUrl}?key=${encodeURIComponent(key)}`;
  }
}
