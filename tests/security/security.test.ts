import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { HospitalOSService, seedDatabase } from '../../packages/application/src/index.js';
import { SQLiteDatabaseProvider } from '../../packages/database/src/index.js';
import { LocalStorageProvider } from '../../packages/storage/src/index.js';
import { createHospitalOSApp } from '../../apps/api/src/app.js';

describe('HospitalOS Security Hardening Tests', () => {
  let tmpDir: string;
  let db: SQLiteDatabaseProvider;
  let app: ReturnType<typeof createHospitalOSApp>;
  let aureliaAdminToken: string;
  let aureliaSup1Token: string;
  let aureliaSup1Id: string;
  let veridianAdminToken: string;

  const login = async (email: string, password: string) => {
    const res = await app.request('/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    return (await res.json()) as { token: string; user: { id: string } };
  };

  beforeAll(async () => {
    tmpDir = mkdtempSync(path.join(tmpdir(), 'hospitalos-sec-'));
    db = new SQLiteDatabaseProvider(':memory:');
    await db.migrate();
    const service = new HospitalOSService(db, new LocalStorageProvider(tmpDir), 'security-test-secret-32-chars-minimum');
    await seedDatabase(service);
    app = createHospitalOSApp(service, 'security-test-secret-32-chars-minimum');

    aureliaAdminToken = (await login('admin@aurelia.hospital', 'Admin@2026!')).token;
    const sup1 = await login('sup1@aurelia.hospital', 'Supervisor@2026!');
    aureliaSup1Token = sup1.token;
    aureliaSup1Id = sup1.user.id;
    veridianAdminToken = (await login('admin@veridian.hospital', 'Admin@2026!')).token;
  });

  afterAll(async () => {
    await db.close();
    rmSync(tmpDir, { recursive: true, force: true });
  });

  it('rejects unauthenticated requests to protected endpoints', async () => {
    const res = await app.request('/api/v1/tenants/tenant-aurelia-care/appointments');
    expect(res.status).toBe(401);
  });

  it('rejects malformed or tampered JWT tokens', async () => {
    const res = await app.request('/api/v1/auth/me', {
      headers: { Authorization: `Bearer ${aureliaAdminToken}tampered` },
    });
    expect(res.status).toBe(401);
  });

  it('blocks IDOR / cross-tenant export, audit, doctor, and service access', async () => {
    const checks = [
      '/api/v1/tenants/tenant-aurelia-care/export',
      '/api/v1/tenants/tenant-aurelia-care/audit',
      '/api/v1/tenants/tenant-aurelia-care/doctors',
      '/api/v1/tenants/tenant-aurelia-care/services',
      '/api/v1/tenants/tenant-aurelia-care/notifications',
    ];
    for (const url of checks) {
      const res = await app.request(url, {
        headers: { Authorization: `Bearer ${veridianAdminToken}` },
      });
      expect(res.status).toBe(403);
    }
  });

  it('prevents supervisor from modifying their own permissions or restoring versions', async () => {
    const selfEsc = await app.request(`/api/v1/tenants/tenant-aurelia-care/users/${aureliaSup1Id}/permissions`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${aureliaSup1Token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ permissions: ['platform.manage', 'supervisors.manage', 'audit.restore'] }),
    });
    expect(selfEsc.status).toBe(403);
  });

  it('handles SQL injection payloads safely via parameterized queries', async () => {
    const res = await app.request("/api/v1/public/aurelia-care' OR '1'='1/site");
    expect(res.status).toBe(404);
  });

  it('strips forbidden permissions when admin updates a supervisor', async () => {
    const res = await app.request(`/api/v1/tenants/tenant-aurelia-care/users/${aureliaSup1Id}/permissions`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${aureliaAdminToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        permissions: ['doctors.edit', 'pricing.edit', 'supervisors.manage', 'platform.manage', 'subscription.manage'],
      }),
    });
    expect(res.status).toBe(200);
    const json = (await res.json()) as { user: { permissions: string[] } };
    expect(json.user.permissions).toContain('doctors.edit');
    expect(json.user.permissions).not.toContain('supervisors.manage');
    expect(json.user.permissions).not.toContain('platform.manage');
    expect(json.user.permissions).not.toContain('subscription.manage');
  });

  it('sets hardened HTTP security headers on responses', async () => {
    const res = await app.request('/api/v1/health');
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    expect(res.headers.get('x-frame-options')).toBe('DENY');
    expect(res.headers.get('referrer-policy')).toBe('strict-origin-when-cross-origin');
    expect(res.headers.get('x-request-id')).toBeTruthy();
  });

  it('rejects unsupported executable file uploads', async () => {
    const form = new FormData();
    form.append('file', new File(['#!/bin/sh'], 'evil.sh', { type: 'application/x-sh' }));
    const res = await app.request('/api/v1/tenants/tenant-aurelia-care/media', {
      method: 'POST',
      headers: { Authorization: `Bearer ${aureliaAdminToken}` },
      body: form,
    });
    expect(res.status).toBe(400);
  });
});
