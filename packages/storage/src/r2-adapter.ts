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

export interface R2ObjectLike {
  key: string;
  size: number;
  httpMetadata?: { contentType?: string };
  customMetadata?: Record<string, string>;
  arrayBuffer(): Promise<ArrayBuffer>;
}

export interface R2BucketLike {
  put(key: string, value: Uint8Array, options?: { httpMetadata?: { contentType?: string }; customMetadata?: Record<string, string> }): Promise<unknown>;
  get(key: string): Promise<R2ObjectLike | null>;
  head(key: string): Promise<Omit<R2ObjectLike, 'arrayBuffer'> | null>;
  delete(key: string): Promise<void>;
}

export class R2StorageProvider implements StorageProvider {
  readonly providerName = 'r2' as const;

  constructor(
    private readonly bucket: R2BucketLike,
    private readonly publicBaseUrl = '/api/v1/media/file'
  ) {}

  async upload(data: Uint8Array, options: StorageOptions): Promise<StoredObject> {
    if (!ALLOWED_MIME_TYPES.has(options.mimeType)) {
      throw new ValidationError(`Unsupported file type: ${options.mimeType}`);
    }
    if (data.byteLength > MAX_UPLOAD_BYTES) {
      throw new ValidationError('File exceeds maximum allowed size of 10MB');
    }
    const key = buildObjectKey(options, generateId());
    await this.bucket.put(key, data, {
      httpMetadata: { contentType: options.mimeType },
      customMetadata: {
        tenantId: options.tenantId,
        visibility: options.visibility,
        originalName: options.originalName,
      },
    });
    const checksumSha256 = await sha256Hex(data);
    return {
      key,
      sizeBytes: data.byteLength,
      checksumSha256,
      mimeType: options.mimeType,
      url: await this.getUrl(key),
      provider: 'r2',
    };
  }

  async read(key: string): Promise<{ data: Uint8Array; mimeType: string } | null> {
    const obj = await this.bucket.get(key);
    if (!obj) return null;
    const buf = await obj.arrayBuffer();
    return {
      data: new Uint8Array(buf),
      mimeType: obj.httpMetadata?.contentType ?? 'application/octet-stream',
    };
  }

  async delete(key: string): Promise<void> {
    await this.bucket.delete(key);
  }

  async getMetadata(key: string): Promise<StoredObjectMetadata | null> {
    const obj = await this.bucket.head(key);
    if (!obj) return null;
    return {
      key: obj.key,
      sizeBytes: obj.size,
      mimeType: obj.httpMetadata?.contentType ?? 'application/octet-stream',
      visibility: (obj.customMetadata?.visibility as 'public' | 'private') ?? 'public',
    };
  }

  async getUrl(key: string): Promise<string> {
    return `${this.publicBaseUrl}?key=${encodeURIComponent(key)}`;
  }
}
