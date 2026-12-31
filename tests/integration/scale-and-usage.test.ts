import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { HospitalOSService, evaluateThreshold, seedDatabase } from '../../packages/application/src/index.js';
import { SQLiteDatabaseProvider } from '../../packages/database/src/index.js';
import { LocalStorageProvider } from '../../packages/storage/src/index.js';
import { createHospitalOSApp } from '../../apps/api/src/app.js';

describe('Cloudflare Free-Tier Optimisation, Idempotency & Load Test', () => {
  let tmpDir: string;
  let db: SQLiteDatabaseProvider;
  let app: ReturnType<typeof createHospitalOSApp>;
  let superAdminToken: string;

  beforeAll(async () => {
    tmpDir = mkdtempSync(path.join(tmpdir(), 'hospitalos-scale-'));
    db = new SQLiteDatabaseProvider(':memory:');
    await db.migrate();
    const service = new HospitalOSService(db, new LocalStorageProvider(tmpDir), 'scale-test-secret-32-chars-minimum');
    await seedDatabase(service);
    app = createHospitalOSApp(service, 'scale-test-secret-32-chars-minimum');

    const res = await app.request('/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'superadmin@hospitalos.com', password: 'SuperAdmin@2026!' }),
    });
    superAdminToken = ((await res.json()) as { token: string }).token;
  });

  afterAll(async () => {
    await db.close();
    rmSync(tmpDir, { recursive: true, force: true });
  });

  it('evaluates internal usage alert thresholds accurately (50/70/85/95/100)', () => {
    expect(evaluateThreshold(12)).toBe('ok');
    expect(evaluateThreshold(50)).toBe('info');
    expect(evaluateThreshold(72)).toBe('warning');
    expect(evaluateThreshold(88)).toBe('critical');
    expect(evaluateThreshold(96)).toBe('upgrade');
    expect(evaluateThreshold(100)).toBe('exceeded');
  });

  it('caches public hospital bundles per tenant and tracks cache HIT/MISS', async () => {
    const first = await app.request('/api/v1/public/aurelia-care/site');
    expect(first.status).toBe(200);
    expect(first.headers.get('x-cache')).toBe('MISS');

    const second = await app.request('/api/v1/public/aurelia-care/site');
    expect(second.status).toBe(200);
    expect(second.headers.get('x-cache')).toBe('HIT');

    const usageRes = await app.request('/api/v1/platform/usage', {
      headers: { Authorization: `Bearer ${superAdminToken}` },
    });
    expect(usageRes.status).toBe(200);
    const usage = (await usageRes.json()) as { cacheHitRatio: number; metrics: Array<{ key: string; used: number }> };
    expect(usage.cacheHitRatio).toBeGreaterThan(0);
    expect(usage.metrics.find((m) => m.key === 'worker_requests')?.used).toBeGreaterThanOrEqual(2);
  });

  it('replays identical booking response safely on duplicate Idempotency-Key', async () => {
    const payload = {
      doctorId: 'doc-aurelia-meera',
      consultationType: 'online',
      appointmentDate: '2027-02-10',
      slotTime: '11:00',
      patientName: 'Idempotent Patient',
      patientEmail: 'idem@example.com',
      patientPhone: '+919999988888',
    };
    const key = 'idem-booking-key-001';

    const first = await app.request('/api/v1/public/aurelia-care/appointments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Idempotency-Key': key },
      body: JSON.stringify(payload),
    });
    expect(first.status).toBe(201);
    const b1 = ((await first.json()) as { appointment: { bookingRef: string } }).appointment.bookingRef;

    const replay = await app.request('/api/v1/public/aurelia-care/appointments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Idempotency-Key': key },
      body: JSON.stringify(payload),
    });
    expect(replay.status).toBe(201);
    expect(replay.headers.get('x-idempotent-replay')).toBe('true');
    const b2 = ((await replay.json()) as { appointment: { bookingRef: string } }).appointment.bookingRef;
    expect(b2).toBe(b1);
  });

  it('handles multi-hospital concurrent load test with low latency', async () => {
    const start = performance.now();
    const totalRequests = 60;
    const tasks = Array.from({ length: totalRequests }, (_, i) => {
      const slug = i % 2 === 0 ? 'aurelia-care' : 'veridian-heart';
      return app.request(`/api/v1/public/${slug}/site`);
    });
    const responses = await Promise.all(tasks);
    const elapsedMs = performance.now() - start;

    expect(responses.every((r) => r.status === 200)).toBe(true);
    const rps = Math.round((totalRequests / elapsedMs) * 1000);
    console.log(`[Load Test] ${totalRequests} concurrent multi-tenant requests completed in ${elapsedMs.toFixed(1)}ms (~${rps} req/s)`);
    expect(elapsedMs).toBeLessThan(5000);
  });
});
