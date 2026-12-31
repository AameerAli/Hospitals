export interface StorageOptions {
  tenantId: string;
  originalName: string;
  mimeType: string;
  visibility: 'public' | 'private';
  category?: string;
}

export interface StoredObject {
  key: string;
  sizeBytes: number;
  checksumSha256: string;
  mimeType: string;
  url: string;
  provider: 'local' | 'r2' | 's3';
}

export interface StoredObjectMetadata {
  key: string;
  sizeBytes: number;
  mimeType: string;
  visibility: 'public' | 'private';
}

export interface StorageProvider {
  readonly providerName: 'local' | 'r2' | 's3';
  upload(data: Uint8Array, options: StorageOptions): Promise<StoredObject>;
  read(key: string): Promise<{ data: Uint8Array; mimeType: string } | null>;
  delete(key: string): Promise<void>;
  getMetadata(key: string): Promise<StoredObjectMetadata | null>;
  getUrl(key: string): Promise<string>;
}

export const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
  'image/svg+xml',
  'application/pdf',
]);

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

export async function sha256Hex(data: Uint8Array): Promise<string> {
  const copy = new Uint8Array(data.byteLength);
  copy.set(data);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', copy.buffer as ArrayBuffer);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function sanitizeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120);
}

export function buildObjectKey(options: StorageOptions, id: string): string {
  const safeName = sanitizeFileName(options.originalName);
  const cat = sanitizeFileName(options.category ?? 'general');
  return `${options.tenantId}/${options.visibility}/${cat}/${id}-${safeName}`;
}
