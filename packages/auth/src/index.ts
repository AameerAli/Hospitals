import {
  ForbiddenError,
  UnauthorizedError,
  type PermissionKey,
  type RequestContext,
  type Role,
} from '@hospitalos/domain';

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(str: string): Uint8Array {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

// Web Crypto compatible PBKDF2-SHA256 password hashing (works on Node.js AND Cloudflare Workers)
export async function hashPassword(password: string): Promise<string> {
  const salt = globalThis.crypto.getRandomValues(new Uint8Array(16));
  const iterations = 100000;
  const keyMaterial = await globalThis.crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const derivedBits = await globalThis.crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    keyMaterial,
    256
  );
  return `pbkdf2$${iterations}$${toBase64Url(salt)}$${toBase64Url(new Uint8Array(derivedBits))}`;
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  const parts = storedHash.split('$');
  if (parts.length !== 4 || parts[0] !== 'pbkdf2') return false;
  const iterations = Number(parts[1]);
  const salt = fromBase64Url(parts[2]);
  const expectedHash = fromBase64Url(parts[3]);
  const saltCopy = new Uint8Array(salt.byteLength);
  saltCopy.set(salt);

  const keyMaterial = await globalThis.crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const derivedBits = await globalThis.crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: saltCopy.buffer as ArrayBuffer, iterations, hash: 'SHA-256' },
    keyMaterial,
    256
  );
  return timingSafeEqual(new Uint8Array(derivedBits), expectedHash);
}

export interface TokenPayload {
  sub: string;
  email: string;
  name: string;
  role: Role;
  tenantId: string | null;
  permissions: PermissionKey[];
  sid: string;
  tv?: number;
  iat: number;
  exp: number;
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  return globalThis.crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  );
}

export async function signToken(
  payload: Omit<TokenPayload, 'iat' | 'exp'>,
  secret: string,
  ttlSeconds = 86400
): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const fullPayload: TokenPayload = { ...payload, iat: now, exp: now + ttlSeconds };
  const headerB64 = toBase64Url(new TextEncoder().encode(JSON.stringify({ alg: 'HS256', typ: 'JWT' })));
  const payloadB64 = toBase64Url(new TextEncoder().encode(JSON.stringify(fullPayload)));
  const signingInput = `${headerB64}.${payloadB64}`;
  const key = await importHmacKey(secret);
  const sig = await globalThis.crypto.subtle.sign('HMAC', key, new TextEncoder().encode(signingInput));
  return `${signingInput}.${toBase64Url(new Uint8Array(sig))}`;
}

export async function verifyToken(token: string, secret: string): Promise<TokenPayload> {
  const parts = token.split('.');
  if (parts.length !== 3) throw new UnauthorizedError('Malformed token');
  const [headerB64, payloadB64, sigB64] = parts;
  const signingInput = `${headerB64}.${payloadB64}`;
  const key = await importHmacKey(secret);
  const sigBytes = fromBase64Url(sigB64);
  const sigCopy = new Uint8Array(sigBytes.byteLength);
  sigCopy.set(sigBytes);
  const valid = await globalThis.crypto.subtle.verify(
    'HMAC',
    key,
    sigCopy.buffer as ArrayBuffer,
    new TextEncoder().encode(signingInput)
  );
  if (!valid) throw new UnauthorizedError('Invalid token signature');
  const payload = JSON.parse(new TextDecoder().decode(fromBase64Url(payloadB64))) as TokenPayload;
  if (!payload.exp || payload.exp < Math.floor(Date.now() / 1000)) {
    throw new UnauthorizedError('Token expired');
  }
  return payload;
}

export function hasPermission(ctx: Pick<RequestContext, 'userRole' | 'permissions'>, permission: PermissionKey): boolean {
  if (ctx.userRole === 'platform_super_admin') return true;
  if (ctx.userRole === 'hospital_admin' && permission !== 'platform.manage' && permission !== 'subscription.manage') {
    return true;
  }
  return ctx.permissions.includes(permission);
}

export function requirePermission(ctx: RequestContext, permission: PermissionKey): void {
  if (!hasPermission(ctx, permission)) {
    throw new ForbiddenError(`Missing required permission: ${permission}`);
  }
}

export function requireTenantMatch(ctx: RequestContext, targetTenantId: string): void {
  if (ctx.userRole === 'platform_super_admin') return;
  if (!ctx.tenantId || ctx.tenantId !== targetTenantId) {
    throw new ForbiddenError('Cross-tenant access denied');
  }
}
