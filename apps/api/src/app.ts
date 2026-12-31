import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { verifyToken } from '@hospitalos/auth';
import { exportDatabasePortable, migrateDatabasePortable, SQLiteDatabaseProvider } from '@hospitalos/database';
import {
  AppError,
  UnauthorizedError,
  ValidationError,
  generateId,
  type RequestContext,
} from '@hospitalos/domain';
import { UsageTracker, type HospitalOSService } from '@hospitalos/application';
import {
  assignSupervisorSchema,
  contentPageSchema,
  createAppointmentSchema,
  createCertificateSchema,
  createDepartmentSchema,
  createDoctorSchema,
  createServiceSchema,
  createTenantSchema,
  loginSchema,
  restoreAuditSchema,
  reviewApprovalSchema,
  subscriptionPlanSchema,
  supervisorDisableSchema,
  supervisorReactivateSchema,
  supervisorReplaceSchema,
  themeConfigSchema,
  updateAppointmentStatusSchema,
  updateDoctorSchema,
  updateServiceSchema,
  updateTenantSchema,
  updateUserPermissionsSchema,
} from '@hospitalos/validation';

type Variables = {
  ctx: RequestContext;
  requestId: string;
};

// Lightweight in-memory sliding-window rate limiter for local/single-instance protection
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();

// Tenant-aware public site cache (zero mandatory KV dependency; invalidated on tenant writes)
const publicSiteCache = new Map<string, { expiresAt: number; payload: unknown }>();
const PUBLIC_CACHE_TTL_MS = 30_000;

export function createHospitalOSApp(service: HospitalOSService, jwtSecret: string) {
  const app = new Hono<{ Variables: Variables }>();
  const usageTracker = new UsageTracker(service.db);

  const invalidateTenantCache = (slugOrId: string) => {
    for (const key of publicSiteCache.keys()) {
      if (key.includes(slugOrId)) publicSiteCache.delete(key);
    }
    publicSiteCache.clear(); // safe conservative flush on mutation
  };

  // Security headers & request ID
  app.use('*', async (c, next) => {
    const requestId = c.req.header('x-request-id') ?? generateId();
    c.set('requestId', requestId);
    await next();
    c.header('X-Request-Id', requestId);
    c.header('X-Content-Type-Options', 'nosniff');
    c.header('X-Frame-Options', 'DENY');
    c.header('Referrer-Policy', 'strict-origin-when-cross-origin');
    c.header('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  });

  app.use(
    '*',
    cors({
      origin: (origin) => origin || '*',
      allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowHeaders: ['Content-Type', 'Authorization', 'X-Request-Id'],
      credentials: true,
    })
  );

  // Basic rate limiting on mutating API calls
  app.use('/api/*', async (c, next) => {
    if (c.req.method === 'OPTIONS') return next();
    const ip = c.req.header('x-forwarded-for') ?? 'local';
    const key = `${ip}:${c.req.path.includes('/auth/') ? 'auth' : 'api'}`;
    const limit = c.req.path.includes('/auth/') ? 60 : 300;
    const now = Date.now();
    const bucket = rateLimitMap.get(key);
    if (!bucket || bucket.resetAt < now) {
      rateLimitMap.set(key, { count: 1, resetAt: now + 60_000 });
    } else {
      bucket.count += 1;
      if (bucket.count > limit) {
        return c.json({ error: { code: 'RATE_LIMITED', message: 'Too many requests, please retry shortly.' } }, 429);
      }
    }
    return next();
  });

  // Centralised error handler
  app.onError((err, c) => {
    if (err instanceof AppError) {
      return c.json({ error: { code: err.code, message: err.message, details: err.details } }, err.statusCode as 400);
    }
    console.error('[HospitalOS API Error]', err);
    return c.json({ error: { code: 'INTERNAL_ERROR', message: 'An unexpected server error occurred.' } }, 500);
  });

  // Auth middleware helper
  const requireAuth = async (c: { req: { header: (k: string) => string | undefined }; get: (k: 'requestId') => string; set: (k: 'ctx', v: RequestContext) => void }, next: () => Promise<void>) => {
    const authHeader = c.req.header('authorization') ?? '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!token) throw new UnauthorizedError('Missing Authorization Bearer token');
    const payload = await verifyToken(token, jwtSecret);
    // Live session revocation check: disabled/suspended users or bumped token_version are rejected immediately
    const userRow = await service.db.queryOne<{ status: string; token_version: number }>(
      'SELECT status, token_version FROM users WHERE id = ? LIMIT 1',
      [payload.sub]
    );
    if (!userRow || userRow.status === 'disabled' || userRow.status === 'suspended') {
      throw new UnauthorizedError('Your account is disabled or suspended. Session revoked.');
    }
    if (payload.tv !== undefined && Number(userRow.token_version ?? 1) !== payload.tv) {
      throw new UnauthorizedError('Session has been revoked. Please sign in again.');
    }
    c.set('ctx', {
      requestId: c.get('requestId'),
      tenantId: payload.tenantId ?? 'platform',
      userId: payload.sub,
      userRole: payload.role,
      userName: payload.name,
      permissions: payload.permissions,
      sessionId: payload.sid,
      ipAddress: c.req.header('x-forwarded-for') ?? null,
      userAgent: c.req.header('user-agent') ?? null,
    });
    await next();
  };

  const parseBody = async <T>(c: { req: { json: () => Promise<unknown> } }, schema: { safeParse: (d: unknown) => { success: boolean; data?: T; error?: { flatten: () => unknown } } }): Promise<T> => {
    const raw = await c.req.json();
    const parsed = schema.safeParse(raw);
    if (!parsed.success) {
      throw new ValidationError('Invalid request payload', parsed.error?.flatten());
    }
    return parsed.data as T;
  };

  // ---------- HEALTH ----------
  app.get('/api/v1/health', async (c) => {
    const dbOk = await service.db.healthCheck();
    return c.json({ status: dbOk ? 'ok' : 'degraded', dialect: service.db.dialect, storage: service.storage.providerName, timestamp: new Date().toISOString() });
  });

  // ---------- PUBLIC ENDPOINTS (Tenant resolved by slug or domain) ----------
  app.get('/api/v1/public/hospitals', async (c) => {
    const tenants = await service.listTenants();
    return c.json({
      hospitals: tenants
        .filter((t) => t.status === 'active' || t.status === 'trial')
        .map((t) => ({ id: t.id, slug: t.slug, name: t.name, tagline: t.tagline, city: t.city, state: t.state, subdomain: t.subdomain, primaryDomain: t.primaryDomain })),
    });
  });

  app.get('/api/v1/public/:tenantSlug/site', async (c) => {
    const slug = c.req.param('tenantSlug');
    const cacheKey = `site:${slug.toLowerCase()}`;
    const cached = publicSiteCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      await usageTracker.increment(slug, { workerRequests: 1, cacheHits: 1 }).catch(() => undefined);
      c.header('X-Cache', 'HIT');
      c.header('Cache-Control', 'public, max-age=30, stale-while-revalidate=120');
      return c.json(cached.payload);
    }
    const bundle = await service.getPublicSiteBundle(slug);
    publicSiteCache.set(cacheKey, { expiresAt: Date.now() + PUBLIC_CACHE_TTL_MS, payload: bundle });
    await usageTracker.increment(bundle.tenant.id, { workerRequests: 1, cacheMisses: 1, dbReads: 10 }).catch(() => undefined);
    c.header('X-Cache', 'MISS');
    c.header('Cache-Control', 'public, max-age=30, stale-while-revalidate=120');
    return c.json(bundle);
  });

  app.get('/api/v1/public/:tenantSlug/doctors/:doctorId/slots', async (c) => {
    const tenant = await service.getTenantBySlugOrDomain(c.req.param('tenantSlug'));
    if (!tenant) throw new AppError(404, 'NOT_FOUND', 'Hospital not found');
    const date = c.req.query('date') ?? new Date().toISOString().slice(0, 10);
    const result = await service.getAvailableSlots(tenant.id, c.req.param('doctorId'), date);
    await usageTracker.increment(tenant.id, { workerRequests: 1, dbReads: 2 }).catch(() => undefined);
    return c.json(result);
  });

  app.post('/api/v1/public/:tenantSlug/appointments', async (c) => {
    const tenant = await service.getTenantBySlugOrDomain(c.req.param('tenantSlug'));
    if (!tenant) throw new AppError(404, 'NOT_FOUND', 'Hospital not found');

    // Idempotency protection: safely return the original booking on retry
    const idempotencyKey = c.req.header('idempotency-key')?.trim();
    if (idempotencyKey) {
      const existing = await service.db.queryOne<{ response_status: number; response_json: string }>(
        'SELECT response_status, response_json FROM idempotency_keys WHERE tenant_id = ? AND idempotency_key = ? LIMIT 1',
        [tenant.id, idempotencyKey]
      );
      if (existing) {
        c.header('X-Idempotent-Replay', 'true');
        return c.json(JSON.parse(existing.response_json), existing.response_status as 201);
      }
    }

    const body = await parseBody(c, createAppointmentSchema);
    const appointment = await service.bookAppointment(tenant.id, body);
    const responsePayload = { appointment };

    if (idempotencyKey) {
      await service.db.execute(
        'INSERT OR IGNORE INTO idempotency_keys (tenant_id, idempotency_key, operation, response_status, response_json, created_at) VALUES (?, ?, ?, ?, ?, ?)',
        [tenant.id, idempotencyKey, 'book_appointment', 201, JSON.stringify(responsePayload), new Date().toISOString()]
      );
    }

    await usageTracker.increment(tenant.id, { workerRequests: 1, dbReads: 2, dbWrites: 2 }).catch(() => undefined);
    return c.json(responsePayload, 201);
  });

  // SEO endpoints (dynamic per tenant)
  app.get('/api/v1/public/:tenantSlug/seo/sitemap.xml', async (c) => {
    const tenant = await service.getTenantBySlugOrDomain(c.req.param('tenantSlug'));
    if (!tenant) return c.text('Not found', 404);
    const doctors = await service.listDoctors(tenant.id);
    const base = `https://${tenant.primaryDomain || `${tenant.subdomain}.hospitalos.com`}`;
    const urls = [
      '', '/about', '/departments', '/doctors', '/services', '/pricing',
      '/certificates', '/gallery', '/blog', '/faqs', '/contact', '/book',
      ...doctors.filter((d) => d.isActive).map((d) => `/doctors/${d.slug}`),
    ];
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
      .map((u) => `  <url><loc>${base}${u}</loc><lastmod>${tenant.updatedAt.slice(0, 10)}</lastmod></url>`)
      .join('\n')}\n</urlset>`;
    return c.text(xml, 200, { 'Content-Type': 'application/xml' });
  });

  // Media file streaming
  app.get('/api/v1/media/file', async (c) => {
    const key = c.req.query('key');
    if (!key) throw new ValidationError('Missing file key');
    const obj = await service.storage.read(key);
    if (!obj) return c.text('Not found', 404);
    const copy = new Uint8Array(obj.data.byteLength);
    copy.set(obj.data);
    return new Response(copy.buffer as ArrayBuffer, {
      status: 200,
      headers: {
        'Content-Type': obj.mimeType,
        'Cache-Control': key.includes('/public/') ? 'public, max-age=86400' : 'private, no-store',
      },
    });
  });

  // ---------- AUTH ----------
  app.post('/api/v1/auth/login', async (c) => {
    const body = await parseBody(c, loginSchema);
    const result = await service.login(body.email, body.password, body.tenantSlug);
    return c.json(result);
  });

  app.get('/api/v1/auth/me', requireAuth, async (c) => {
    const ctx = c.get('ctx');
    const tenant = ctx.tenantId && ctx.tenantId !== 'platform' ? await service.getTenantById(ctx.tenantId) : null;
    return c.json({
      user: {
        id: ctx.userId,
        fullName: ctx.userName,
        role: ctx.userRole,
        tenantId: ctx.tenantId === 'platform' ? null : ctx.tenantId,
        permissions: ctx.permissions,
      },
      tenant,
    });
  });

  // ---------- PLATFORM SUPER ADMIN ----------
  app.get('/api/v1/platform/overview', requireAuth, async (c) => {
    return c.json(await service.getPlatformOverview(c.get('ctx')));
  });

  app.get('/api/v1/platform/usage', requireAuth, async (c) => {
    const ctx = c.get('ctx');
    if (ctx.userRole !== 'platform_super_admin') {
      throw new AppError(403, 'FORBIDDEN', 'Platform Super Admin access required');
    }
    return c.json(await usageTracker.getInfrastructureSummary());
  });

  app.get('/api/v1/platform/plans', async (c) => {
    return c.json({ plans: await service.listPlans() });
  });

  app.post('/api/v1/platform/plans', requireAuth, async (c) => {
    const body = await parseBody(c, subscriptionPlanSchema);
    const plan = await service.createPlan(c.get('ctx'), body);
    return c.json({ plan }, 201);
  });

  app.post('/api/v1/platform/tenants', requireAuth, async (c) => {
    const body = await parseBody(c, createTenantSchema);
    const result = await service.createTenant(c.get('ctx'), body);
    return c.json(result, 201);
  });

  // Portable DB Export & Live Dry-Run Migration Test
  app.get('/api/v1/platform/tenants/:tenantId/export', requireAuth, async (c) => {
    const ctx = c.get('ctx');
    if (ctx.userRole !== 'platform_super_admin' && ctx.tenantId !== c.req.param('tenantId')) {
      throw new AppError(403, 'FORBIDDEN', 'Cross-tenant export denied');
    }
    const exported = await exportDatabasePortable(service.db, c.req.param('tenantId'));
    return c.json(exported);
  });

  app.post('/api/v1/platform/migration/verify', requireAuth, async (c) => {
    const ctx = c.get('ctx');
    if (ctx.userRole !== 'platform_super_admin') {
      throw new AppError(403, 'FORBIDDEN', 'Platform Super Admin access required');
    }
    // Performs a real in-memory SQLite target verification migration to prove portability & checksum integrity
    const targetDb = new SQLiteDatabaseProvider(':memory:');
    await targetDb.migrate();
    try {
      const report = await migrateDatabasePortable(service.db, targetDb, { dryRun: false });
      return c.json({ report });
    } finally {
      await targetDb.close();
    }
  });

  // ---------- TENANT-SCOPED ADMIN & SUPERVISOR ROUTES ----------
  app.get('/api/v1/tenants/:tenantId', requireAuth, async (c) => {
    const ctx = c.get('ctx');
    const tenantId = c.req.param('tenantId');
    if (ctx.userRole !== 'platform_super_admin' && ctx.tenantId !== tenantId) {
      throw new AppError(403, 'FORBIDDEN', 'Cross-tenant access denied');
    }
    const tenant = await service.getTenantById(tenantId);
    if (!tenant) throw new AppError(404, 'NOT_FOUND', 'Tenant not found');
    return c.json({ tenant });
  });

  app.patch('/api/v1/tenants/:tenantId', requireAuth, async (c) => {
    const body = await parseBody(c, updateTenantSchema);
    const tenant = await service.updateTenant(c.get('ctx'), c.req.param('tenantId'), body);
    invalidateTenantCache(c.req.param('tenantId'));
    return c.json({ tenant });
  });

  // Dedicated Admin-Only Supervisor Lifecycle Endpoints (Disable / Reactivate / Replace)
  app.post('/api/admin/supervisors/:id/disable', requireAuth, async (c) => {
    const body = await parseBody(c, supervisorDisableSchema);
    const supervisor = await service.disableSupervisor(c.get('ctx'), c.req.param('id'), body.reason);
    return c.json({ supervisor });
  });

  app.post('/api/admin/supervisors/:id/reactivate', requireAuth, async (c) => {
    const body = await parseBody(c, supervisorReactivateSchema);
    const supervisor = await service.reactivateSupervisor(c.get('ctx'), c.req.param('id'), body.reason);
    return c.json({ supervisor });
  });

  app.post('/api/admin/supervisors/:id/replace', requireAuth, async (c) => {
    const body = await parseBody(c, supervisorReplaceSchema);
    const supervisor = await service.replaceSupervisorById(c.get('ctx'), c.req.param('id'), body);
    return c.json({ supervisor });
  });

  // Users & Strict Two-Supervisor Management
  app.get('/api/v1/tenants/:tenantId/users', requireAuth, async (c) => {
    const users = await service.listTenantUsers(c.get('ctx'), c.req.param('tenantId'));
    return c.json({ users });
  });

  app.get('/api/v1/tenants/:tenantId/supervisors', requireAuth, async (c) => {
    const result = await service.getSupervisors(c.get('ctx'), c.req.param('tenantId'));
    return c.json(result);
  });

  app.post('/api/v1/tenants/:tenantId/supervisors', requireAuth, async (c) => {
    const raw = (await c.req.json()) as { slot?: number };
    // Explicitly return 409 Conflict if attempting to create a 3rd supervisor slot
    if (raw.slot !== 1 && raw.slot !== 2) {
      return c.json(
        { error: { code: 'SUPERVISOR_LIMIT_EXCEEDED', message: 'Every hospital is limited to strictly 2 supervisors (slot 1 and slot 2).' } },
        409
      );
    }
    const parsed = assignSupervisorSchema.safeParse(raw);
    if (!parsed.success) throw new ValidationError('Invalid supervisor payload', parsed.error.flatten());
    const user = await service.assignOrReplaceSupervisor(c.get('ctx'), c.req.param('tenantId'), parsed.data);
    return c.json({ supervisor: user }, 201);
  });

  app.patch('/api/v1/tenants/:tenantId/users/:userId/permissions', requireAuth, async (c) => {
    const body = await parseBody(c, updateUserPermissionsSchema);
    const user = await service.updateUserPermissions(c.get('ctx'), c.req.param('tenantId'), c.req.param('userId'), body);
    return c.json({ user });
  });

  // Departments
  app.get('/api/v1/tenants/:tenantId/departments', requireAuth, async (c) => {
    const ctx = c.get('ctx');
    if (ctx.userRole !== 'platform_super_admin' && ctx.tenantId !== c.req.param('tenantId')) {
      throw new AppError(403, 'FORBIDDEN', 'Cross-tenant access denied');
    }
    return c.json({ departments: await service.listDepartments(c.req.param('tenantId')) });
  });

  app.post('/api/v1/tenants/:tenantId/departments', requireAuth, async (c) => {
    const body = await parseBody(c, createDepartmentSchema);
    const department = await service.createDepartment(c.get('ctx'), c.req.param('tenantId'), body);
    return c.json({ department }, 201);
  });

  // Doctors
  app.get('/api/v1/tenants/:tenantId/doctors', requireAuth, async (c) => {
    const ctx = c.get('ctx');
    if (ctx.userRole !== 'platform_super_admin' && ctx.tenantId !== c.req.param('tenantId')) {
      throw new AppError(403, 'FORBIDDEN', 'Cross-tenant access denied');
    }
    return c.json({ doctors: await service.listDoctors(c.req.param('tenantId')) });
  });

  app.post('/api/v1/tenants/:tenantId/doctors', requireAuth, async (c) => {
    const body = await parseBody(c, createDoctorSchema);
    const doctor = await service.createDoctor(c.get('ctx'), c.req.param('tenantId'), body);
    invalidateTenantCache(c.req.param('tenantId'));
    return c.json({ doctor }, 201);
  });

  app.patch('/api/v1/tenants/:tenantId/doctors/:doctorId', requireAuth, async (c) => {
    const body = await parseBody(c, updateDoctorSchema);
    const result = await service.updateDoctor(c.get('ctx'), c.req.param('tenantId'), c.req.param('doctorId'), body);
    invalidateTenantCache(c.req.param('tenantId'));
    return c.json(result);
  });

  app.delete('/api/v1/tenants/:tenantId/doctors/:doctorId', requireAuth, async (c) => {
    await service.deleteDoctor(c.get('ctx'), c.req.param('tenantId'), c.req.param('doctorId'));
    invalidateTenantCache(c.req.param('tenantId'));
    return c.json({ ok: true });
  });

  // Services
  app.get('/api/v1/tenants/:tenantId/services', requireAuth, async (c) => {
    const ctx = c.get('ctx');
    if (ctx.userRole !== 'platform_super_admin' && ctx.tenantId !== c.req.param('tenantId')) {
      throw new AppError(403, 'FORBIDDEN', 'Cross-tenant access denied');
    }
    return c.json({ services: await service.listServices(c.req.param('tenantId')) });
  });

  app.post('/api/v1/tenants/:tenantId/services', requireAuth, async (c) => {
    const body = await parseBody(c, createServiceSchema);
    const item = await service.createService(c.get('ctx'), c.req.param('tenantId'), body);
    invalidateTenantCache(c.req.param('tenantId'));
    return c.json({ service: item }, 201);
  });

  app.patch('/api/v1/tenants/:tenantId/services/:serviceId', requireAuth, async (c) => {
    const body = await parseBody(c, updateServiceSchema);
    const item = await service.updateService(c.get('ctx'), c.req.param('tenantId'), c.req.param('serviceId'), body);
    invalidateTenantCache(c.req.param('tenantId'));
    return c.json({ service: item });
  });

  app.delete('/api/v1/tenants/:tenantId/services/:serviceId', requireAuth, async (c) => {
    await service.deleteService(c.get('ctx'), c.req.param('tenantId'), c.req.param('serviceId'));
    invalidateTenantCache(c.req.param('tenantId'));
    return c.json({ ok: true });
  });

  // Certificates
  app.get('/api/v1/tenants/:tenantId/certificates', requireAuth, async (c) => {
    const ctx = c.get('ctx');
    if (ctx.userRole !== 'platform_super_admin' && ctx.tenantId !== c.req.param('tenantId')) {
      throw new AppError(403, 'FORBIDDEN', 'Cross-tenant access denied');
    }
    return c.json({ certificates: await service.listCertificates(c.req.param('tenantId')) });
  });

  app.post('/api/v1/tenants/:tenantId/certificates', requireAuth, async (c) => {
    const body = await parseBody(c, createCertificateSchema);
    const certificate = await service.createCertificate(c.get('ctx'), c.req.param('tenantId'), body);
    return c.json({ certificate }, 201);
  });

  app.patch('/api/v1/tenants/:tenantId/certificates/:certId', requireAuth, async (c) => {
    const body = await parseBody(c, createCertificateSchema.partial());
    const certificate = await service.updateCertificate(c.get('ctx'), c.req.param('tenantId'), c.req.param('certId'), body);
    return c.json({ certificate });
  });

  // Notifications & Tenant-Scoped Export
  app.get('/api/v1/tenants/:tenantId/notifications', requireAuth, async (c) => {
    return c.json(await service.getNotifications(c.get('ctx'), c.req.param('tenantId')));
  });

  app.get('/api/v1/tenants/:tenantId/export', requireAuth, async (c) => {
    const ctx = c.get('ctx');
    const tenantId = c.req.param('tenantId');
    if (ctx.userRole !== 'platform_super_admin' && ctx.tenantId !== tenantId) {
      throw new AppError(403, 'FORBIDDEN', 'Cross-tenant export denied');
    }
    const exported = await exportDatabasePortable(service.db, tenantId);
    return c.json(exported);
  });

  // Appointments
  app.get('/api/v1/tenants/:tenantId/appointments', requireAuth, async (c) => {
    return c.json({ appointments: await service.listAppointments(c.get('ctx'), c.req.param('tenantId')) });
  });

  app.patch('/api/v1/tenants/:tenantId/appointments/:appointmentId', requireAuth, async (c) => {
    const body = await parseBody(c, updateAppointmentStatusSchema);
    const appointment = await service.updateAppointmentStatus(c.get('ctx'), c.req.param('tenantId'), c.req.param('appointmentId'), body);
    return c.json({ appointment });
  });

  // Content Pages
  app.get('/api/v1/tenants/:tenantId/pages', requireAuth, async (c) => {
    return c.json({ pages: await service.listContentPages(c.req.param('tenantId')) });
  });

  app.put('/api/v1/tenants/:tenantId/pages', requireAuth, async (c) => {
    const body = await parseBody(c, contentPageSchema);
    const page = await service.upsertContentPage(c.get('ctx'), c.req.param('tenantId'), body);
    return c.json({ page });
  });

  // Theme
  app.get('/api/v1/tenants/:tenantId/theme', requireAuth, async (c) => {
    return c.json({ theme: await service.getActiveTheme(c.req.param('tenantId')) });
  });

  app.put('/api/v1/tenants/:tenantId/theme', requireAuth, async (c) => {
    const body = await parseBody(c, themeConfigSchema);
    const theme = await service.saveTheme(c.get('ctx'), c.req.param('tenantId'), body);
    invalidateTenantCache(c.req.param('tenantId'));
    return c.json({ theme });
  });

  // Media Uploads
  app.get('/api/v1/tenants/:tenantId/media', requireAuth, async (c) => {
    return c.json({ media: await service.listMedia(c.req.param('tenantId')) });
  });

  app.post('/api/v1/tenants/:tenantId/media', requireAuth, async (c) => {
    const formData = await c.req.formData();
    const file = formData.get('file');
    if (!(file instanceof File)) throw new ValidationError('Missing file field in multipart form');
    const visibility = formData.get('visibility') === 'private' ? 'private' : 'public';
    const category = String(formData.get('category') ?? 'gallery');
    const altText = String(formData.get('altText') ?? file.name);
    const bytes = new Uint8Array(await file.arrayBuffer());
    const asset = await service.uploadMedia(c.get('ctx'), c.req.param('tenantId'), bytes, {
      originalName: file.name,
      mimeType: file.type || 'image/png',
      visibility,
      category,
      altText,
    });
    return c.json({ asset }, 201);
  });

  // Approvals
  app.get('/api/v1/tenants/:tenantId/approvals', requireAuth, async (c) => {
    return c.json({ approvals: await service.listApprovals(c.get('ctx'), c.req.param('tenantId')) });
  });

  app.post('/api/v1/tenants/:tenantId/approvals/:approvalId/review', requireAuth, async (c) => {
    const body = await parseBody(c, reviewApprovalSchema);
    const approval = await service.reviewApproval(c.get('ctx'), c.req.param('tenantId'), c.req.param('approvalId'), body.decision, body.reason);
    return c.json({ approval });
  });

  // Audit History, Diff & Non-Destructive Restore
  app.get('/api/v1/tenants/:tenantId/audit', requireAuth, async (c) => {
    const result = await service.listAuditEvents(c.get('ctx'), c.req.param('tenantId'), {
      entityType: c.req.query('entityType'),
      entityId: c.req.query('entityId'),
      actorUserId: c.req.query('actorUserId'),
      actorRole: c.req.query('actorRole'),
      actionType: c.req.query('actionType'),
      approvalStatus: c.req.query('approvalStatus'),
      dateFrom: c.req.query('dateFrom'),
      dateTo: c.req.query('dateTo'),
      limit: c.req.query('limit'),
      offset: c.req.query('offset'),
    });
    return c.json(result);
  });

  app.get('/api/v1/tenants/:tenantId/audit/:eventId/diff', requireAuth, async (c) => {
    return c.json(await service.getAuditDiff(c.get('ctx'), c.req.param('tenantId'), c.req.param('eventId')));
  });

  app.post('/api/v1/tenants/:tenantId/audit/:eventId/restore', requireAuth, async (c) => {
    const body = await parseBody(c, restoreAuditSchema);
    const result = await service.restoreFromAuditEvent(c.get('ctx'), c.req.param('tenantId'), c.req.param('eventId'), body);
    return c.json(result);
  });

  return app;
}
