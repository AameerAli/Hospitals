import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { HospitalOSService, seedDatabase } from '../../packages/application/src/index.js';
import { SQLiteDatabaseProvider, migrateDatabasePortable } from '../../packages/database/src/index.js';
import { LocalStorageProvider } from '../../packages/storage/src/index.js';
import { createHospitalOSApp } from '../../apps/api/src/app.js';

describe('HospitalOS End-to-End Multi-Tenant & Governance Tests', () => {
  let tmpDir: string;
  let db: SQLiteDatabaseProvider;
  let service: HospitalOSService;
  let app: ReturnType<typeof createHospitalOSApp>;
  let adminToken: string;
  let sup1Token: string;
  let sup2Token: string;
  let tenant1Id = 'tenant-aurelia-care';
  let tenant2Id = 'tenant-veridian-heart';

  const login = async (email: string, password: string) => {
    const res = await app.request('/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    expect(res.status).toBe(200);
    return (await res.json()) as { token: string; user: { id: string; role: string } };
  };

  beforeAll(async () => {
    tmpDir = mkdtempSync(path.join(tmpdir(), 'hospitalos-test-'));
    db = new SQLiteDatabaseProvider(':memory:');
    await db.migrate();
    const storage = new LocalStorageProvider(tmpDir);
    service = new HospitalOSService(db, storage, 'test-secret-key-at-least-32-characters-long');
    await seedDatabase(service);
    app = createHospitalOSApp(service, 'test-secret-key-at-least-32-characters-long');

    adminToken = (await login('admin@aurelia.hospital', 'Admin@2026!')).token;
    sup1Token = (await login('sup1@aurelia.hospital', 'Supervisor@2026!')).token;
    sup2Token = (await login('sup2@aurelia.hospital', 'Supervisor@2026!')).token;
  });

  afterAll(async () => {
    await db.close();
    rmSync(tmpDir, { recursive: true, force: true });
  });

  it('rejects assigning a 3rd supervisor with 409 Conflict', async () => {
    const res = await app.request(`/api/v1/tenants/${tenant1Id}/supervisors`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ slot: 3, fullName: 'Third Sup', email: 'sup3@aurelia.hospital' }),
    });
    expect(res.status).toBe(409);
  });

  it('blocks cross-tenant access (Tenant 1 admin cannot read Tenant 2 private data)', async () => {
    const res = await app.request(`/api/v1/tenants/${tenant2Id}/appointments`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    expect(res.status).toBe(403);
  });

  it('prevents supervisors from escalating or replacing supervisors', async () => {
    const res = await app.request(`/api/v1/tenants/${tenant1Id}/supervisors`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${sup1Token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ slot: 2, fullName: 'Hijack', email: 'hijack@aurelia.hospital' }),
    });
    expect(res.status).toBe(403);
  });

  it('tracks separate audit histories for Supervisor 1 and Supervisor 2 and restores non-destructively', async () => {
    // Supervisor 1 creates a doctor
    const createRes = await app.request(`/api/v1/tenants/${tenant1Id}/doctors`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${sup1Token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Dr. Audit Test',
        designation: 'Consultant',
        qualifications: 'MBBS, MD',
        speciality: 'General Medicine',
        consultationFee: 500,
      }),
    });
    expect(createRes.status).toBe(201);
    const createdDoc = ((await createRes.json()) as { doctor: { id: string } }).doctor;

    // Admin updates fee from 500 -> 700
    const patchRes = await app.request(`/api/v1/tenants/${tenant1Id}/doctors/${createdDoc.id}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ consultationFee: 700, changeReason: 'Fee bump' }),
    });
    expect(patchRes.status).toBe(200);

    // Supervisor 2 updates a service
    const srvRes = await app.request(`/api/v1/tenants/${tenant1Id}/services/srv-aurelia-echo`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${sup2Token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ description: 'Updated by Supervisor 2' }),
    });
    expect(srvRes.status).toBe(200);

    // Check audit list & diff
    const auditRes = await app.request(`/api/v1/tenants/${tenant1Id}/audit?entityId=${createdDoc.id}`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const auditJson = (await auditRes.json()) as { events: Array<{ eventId: string; actionType: string }> };
    const updateEvent = auditJson.events.find((e) => e.actionType === 'update')!;
    expect(updateEvent).toBeDefined();

    // Restore previous version (700 -> 500)
    const restoreRes = await app.request(`/api/v1/tenants/${tenant1Id}/audit/${updateEvent.eventId}/restore`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason: 'Rollback test' }),
    });
    expect(restoreRes.status).toBe(200);
    const restoreJson = (await restoreRes.json()) as {
      restoredEvent: { actionType: string };
      restoredEntity: { consultationFee: number };
    };
    expect(restoreJson.restoredEvent.actionType).toBe('restore');
    expect(restoreJson.restoredEntity.consultationFee).toBe(500);

    // Verify original audit history was NOT deleted
    const afterAudit = (await (await app.request(`/api/v1/tenants/${tenant1Id}/audit?entityId=${createdDoc.id}`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    })).json()) as { events: Array<{ actionType: string }> };
    expect(afterAudit.events.length).toBeGreaterThanOrEqual(3);
  });

  it('prevents double-booking the same doctor slot', async () => {
    const payload = {
      doctorId: 'doc-aurelia-arvind',
      consultationType: 'in_person',
      appointmentDate: '2027-01-05',
      slotTime: '10:00',
      patientName: 'Test Patient',
      patientEmail: 'patient@example.com',
      patientPhone: '+919876543210',
    };
    const first = await app.request('/api/v1/public/aurelia-care/appointments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    expect(first.status).toBe(201);

    const second = await app.request('/api/v1/public/aurelia-care/appointments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    expect(second.status).toBe(409);
  });

  it('migrates entire database portably with checksum and record-count integrity', async () => {
    const targetDb = new SQLiteDatabaseProvider(':memory:');
    await targetDb.migrate();
    const report = await migrateDatabasePortable(db, targetDb, { dryRun: false });
    expect(report.checksumMatched).toBe(true);
    expect(report.integrityVerified).toBe(true);
    expect(report.errors).toHaveLength(0);
    expect(report.tableCounts.tenants.verified).toBe(true);
    expect(report.tableCounts.audit_events.verified).toBe(true);
    await targetDb.close();
  });
});
