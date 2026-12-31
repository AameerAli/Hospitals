import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { HospitalOSService, seedDatabase } from '../../packages/application/src/index.js';
import { SQLiteDatabaseProvider } from '../../packages/database/src/index.js';
import { LocalStorageProvider } from '../../packages/storage/src/index.js';
import { createHospitalOSApp } from '../../apps/api/src/app.js';

describe('Hospital Profile Editing & Supervisor Lifecycle Security', () => {
  let tmpDir: string;
  let db: SQLiteDatabaseProvider;
  let app: ReturnType<typeof createHospitalOSApp>;
  let adminToken: string;
  let sup1Token: string;
  let sup2Token: string;
  let sup1Id: string;
  let sup2Id: string;
  let veridianAdminToken: string;
  const tenantId = 'tenant-aurelia-care';

  const login = async (email: string, password: string) => {
    const res = await app.request('/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    return { status: res.status, data: (await res.json()) as { token: string; user: { id: string } } };
  };

  beforeAll(async () => {
    tmpDir = mkdtempSync(path.join(tmpdir(), 'hospitalos-life-'));
    db = new SQLiteDatabaseProvider(':memory:');
    await db.migrate();
    const service = new HospitalOSService(db, new LocalStorageProvider(tmpDir), 'lifecycle-test-secret-32-chars-min');
    await seedDatabase(service);
    app = createHospitalOSApp(service, 'lifecycle-test-secret-32-chars-min');

    adminToken = (await login('admin@aurelia.hospital', 'Admin@2026!')).data.token;
    const s1 = await login('sup1@aurelia.hospital', 'Supervisor@2026!');
    sup1Token = s1.data.token;
    sup1Id = s1.data.user.id;
    const s2 = await login('sup2@aurelia.hospital', 'Supervisor@2026!');
    sup2Token = s2.data.token;
    sup2Id = s2.data.user.id;
    veridianAdminToken = (await login('admin@veridian.hospital', 'Admin@2026!')).data.token;
  });

  afterAll(async () => {
    await db.close();
    rmSync(tmpDir, { recursive: true, force: true });
  });

  it('allows Admin, Supervisor 1, and Supervisor 2 to edit hospital details and syncs public site', async () => {
    // Admin edits name
    const rAdmin = await app.request(`/api/v1/tenants/${tenantId}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Aurelia Flagship Hospital', changeReason: 'Admin rename' }),
    });
    expect(rAdmin.status).toBe(200);
    const vAfterAdmin = ((await rAdmin.json()) as { tenant: { versionNumber: number } }).tenant.versionNumber;

    // Supervisor 1 edits phone
    const rSup1 = await app.request(`/api/v1/tenants/${tenantId}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${sup1Token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: '+91 80 9999 1111', expectedVersion: vAfterAdmin, changeReason: 'Sup1 phone update' }),
    });
    expect(rSup1.status).toBe(200);
    const vAfterSup1 = ((await rSup1.json()) as { tenant: { versionNumber: number } }).tenant.versionNumber;

    // Stale concurrent update using old version MUST fail with 409 Conflict
    const stale = await app.request(`/api/v1/tenants/${tenantId}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${sup2Token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: '+91 80 0000 0000', expectedVersion: vAfterAdmin }),
    });
    expect(stale.status).toBe(409);

    // Supervisor 2 edits using latest version -> succeeds
    const rSup2 = await app.request(`/api/v1/tenants/${tenantId}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${sup2Token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ tagline: 'Precision Care, Human Warmth.', expectedVersion: vAfterSup1 }),
    });
    expect(rSup2.status).toBe(200);

    // Public site reflects latest published values immediately (cache invalidated)
    const pub = await app.request('/api/v1/public/aurelia-care/site');
    const bundle = (await pub.json()) as { tenant: { name: string; phone: string; tagline: string } };
    expect(bundle.tenant.name).toBe('Aurelia Flagship Hospital');
    expect(bundle.tenant.phone).toBe('+91 80 9999 1111');
    expect(bundle.tenant.tagline).toBe('Precision Care, Human Warmth.');
  });

  it('prevents Tenant B admin from modifying Tenant A hospital details', async () => {
    const res = await app.request(`/api/v1/tenants/${tenantId}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${veridianAdminToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Hijacked' }),
    });
    expect(res.status).toBe(403);
  });

  it('blocks Supervisor 1/2 from disabling each other or themselves', async () => {
    const s1DisablesS2 = await app.request(`/api/admin/supervisors/${sup2Id}/disable`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${sup1Token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason: 'Unauthorized attempt' }),
    });
    expect(s1DisablesS2.status).toBe(403);

    const s2DisablesS1 = await app.request(`/api/admin/supervisors/${sup1Id}/disable`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${sup2Token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason: 'Unauthorized attempt' }),
    });
    expect(s2DisablesS1.status).toBe(403);

    const s1SelfDisable = await app.request(`/api/admin/supervisors/${sup1Id}/disable`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${sup1Token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason: 'Self disable attempt' }),
    });
    expect(s1SelfDisable.status).toBe(403);
  });

  it('allows Hospital Admin to disable supervisor, immediately revokes existing JWT, preserves history, and reactivates', async () => {
    const dis = await app.request(`/api/admin/supervisors/${sup1Id}/disable`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason: 'Temporary leave of absence' }),
    });
    expect(dis.status).toBe(200);

    // Existing JWT must be IMMEDIATELY rejected
    const revokedCheck = await app.request('/api/v1/auth/me', {
      headers: { Authorization: `Bearer ${sup1Token}` },
    });
    expect(revokedCheck.status).toBe(401);

    // New login must be rejected
    const relogin = await login('sup1@aurelia.hospital', 'Supervisor@2026!');
    expect(relogin.status).toBe(403);

    // Admin reactivates Supervisor 1
    const react = await app.request(`/api/admin/supervisors/${sup1Id}/reactivate`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason: 'Returned from leave' }),
    });
    expect(react.status).toBe(200);

    // Supervisor 1 can log in again
    const loginAgain = await login('sup1@aurelia.hospital', 'Supervisor@2026!');
    expect(loginAgain.status).toBe(200);

    // Audit history contains suspend & activate lifecycle events
    const auditRes = await app.request(`/api/v1/tenants/${tenantId}/audit?entityType=supervisor_lifecycle`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const audit = (await auditRes.json()) as { events: Array<{ actionType: string }> };
    expect(audit.events.some((e) => e.actionType === 'suspend')).toBe(true);
    expect(audit.events.some((e) => e.actionType === 'activate')).toBe(true);
  });

  it('allows Hospital Admin to edit full doctor details strictly inside their own tenant without merging with other hospitals', async () => {
    // Aurelia admin updates Dr. Arvind Krishnan
    const patch = await app.request(`/api/v1/tenants/${tenantId}/doctors/doc-aurelia-arvind`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        designation: 'Chief Interventional Cardiologist',
        qualifications: 'MD, DM, FACC, FSCAI',
        consultationFee: 1450,
        biography: 'Updated biography for Aurelia only.',
        changeReason: 'Updated profile credentials',
      }),
    });
    expect(patch.status).toBe(200);

    // Aurelia public site reflects the updated doctor details immediately
    const aureliaPub = (await (await app.request('/api/v1/public/aurelia-care/site')).json()) as {
      doctors: Array<{ id: string; designation: string; consultationFee: number; biography: string }>;
    };
    const updatedDoc = aureliaPub.doctors.find((d) => d.id === 'doc-aurelia-arvind');
    expect(updatedDoc?.designation).toBe('Chief Interventional Cardiologist');
    expect(updatedDoc?.consultationFee).toBe(1450);
    expect(updatedDoc?.biography).toBe('Updated biography for Aurelia only.');

    // Veridian public site MUST NOT contain Aurelia's doctor or merged edits
    const veridianPub = (await (await app.request('/api/v1/public/veridian-heart/site')).json()) as {
      doctors: Array<{ id: string; fullName: string }>;
    };
    expect(veridianPub.doctors.some((d) => d.id === 'doc-aurelia-arvind')).toBe(false);
    expect(veridianPub.doctors.some((d) => d.id === 'doc-veridian-devika')).toBe(true);

    // Veridian admin CANNOT edit Aurelia's doctor (403)
    const crossEdit = await app.request(`/api/v1/tenants/${tenantId}/doctors/doc-aurelia-arvind`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${veridianAdminToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ consultationFee: 100 }),
    });
    expect(crossEdit.status).toBe(403);

    // Aurelia admin CANNOT edit Veridian's doctor even using Aurelia's tenantId URL (404)
    const spoofedId = await app.request(`/api/v1/tenants/${tenantId}/doctors/doc-veridian-devika`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ consultationFee: 100 }),
    });
    expect(spoofedId.status).toBe(404);
  });
});
