import { AuditEngine, computeDiff } from '@hospitalos/audit';
import { hashPassword, requirePermission, requireTenantMatch, signToken, verifyPassword } from '@hospitalos/auth';
import type { DatabaseProvider } from '@hospitalos/database';
import {
  ConflictError,
  DEFAULT_SUPERVISOR_PERMISSIONS,
  FORBIDDEN_SUPERVISOR_PERMISSIONS,
  ForbiddenError,
  NotFoundError,
  ROLE_DEFAULT_PERMISSIONS,
  SENSITIVE_MODULES,
  UnauthorizedError,
  ValidationError,
  computeCertificateStatus,
  generateId,
  isSupervisorRole,
  slugify,
  utcNow,
  type Appointment,
  type ApprovalRequest,
  type BlogArticle,
  type Certificate,
  type ContentPage,
  type Department,
  type Doctor,
  type DoctorSchedule,
  type FaqItem,
  type MediaAsset,
  type MedicalService,
  type PermissionKey,
  type RequestContext,
  type Role,
  type SubscriptionPlan,
  type SupervisorSlot,
  type Tenant,
  type Testimonial,
  type ThemeConfig,
  type User,
} from '@hospitalos/domain';
import type { StorageProvider } from '@hospitalos/storage';
import {
  mapAppointment,
  mapApproval,
  mapBlog,
  mapCertificate,
  mapContentPage,
  mapDepartment,
  mapDoctor,
  mapFaq,
  mapMedia,
  mapPlan,
  mapSchedule,
  mapService,
  mapTenant,
  mapTestimonial,
  mapTheme,
  mapUser,
} from './mappers.js';

export class HospitalOSService {
  readonly audit = new AuditEngine();

  constructor(
    readonly db: DatabaseProvider,
    readonly storage: StorageProvider,
    private readonly jwtSecret: string
  ) {}

  // ---------- AUTH ----------
  async login(email: string, password: string, tenantSlug?: string) {
    const normalizedEmail = email.trim().toLowerCase();
    let userRow: Record<string, unknown> | null = null;

    if (tenantSlug) {
      const tenant = await this.getTenantBySlugOrDomain(tenantSlug);
      if (tenant) {
        userRow = await this.db.queryOne(
          'SELECT * FROM users WHERE LOWER(email) = ? AND tenant_id = ? LIMIT 1',
          [normalizedEmail, tenant.id]
        );
      }
    }
    if (!userRow) {
      userRow = await this.db.queryOne(
        'SELECT * FROM users WHERE LOWER(email) = ? ORDER BY CASE WHEN role = \'platform_super_admin\' THEN 0 ELSE 1 END LIMIT 1',
        [normalizedEmail]
      );
    }

    if (!userRow) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const user = mapUser(userRow);
    if (user.status === 'suspended' || user.status === 'disabled') {
      throw new ForbiddenError('This account has been disabled or suspended');
    }

    const valid = await verifyPassword(password, String(userRow.password_hash));
    if (!valid) {
      if (user.tenantId) {
        await this.audit.record(this.db, {
          ctx: {
            requestId: generateId(),
            tenantId: user.tenantId,
            userId: user.id,
            userRole: user.role,
            userName: user.fullName,
            permissions: user.permissions,
          },
          actionType: 'login_failed',
          entityType: 'user',
          entityId: user.id,
          entityDisplayName: user.email,
          changeReason: 'Invalid password attempt',
        });
      }
      throw new UnauthorizedError('Invalid email or password');
    }

    const now = utcNow();
    await this.db.execute('UPDATE users SET last_login_at = ?, updated_at = ? WHERE id = ?', [now, now, user.id]);
    const sessionId = generateId();
    const token = await signToken(
      {
        sub: user.id,
        email: user.email,
        name: user.fullName,
        role: user.role,
        tenantId: user.tenantId,
        permissions: user.permissions,
        sid: sessionId,
        tv: user.tokenVersion ?? 1,
      },
      this.jwtSecret
    );

    if (user.tenantId) {
      await this.audit.record(this.db, {
        ctx: {
          requestId: generateId(),
          tenantId: user.tenantId,
          userId: user.id,
          userRole: user.role,
          userName: user.fullName,
          permissions: user.permissions,
          sessionId,
        },
        actionType: 'login',
        entityType: 'user',
        entityId: user.id,
        entityDisplayName: user.fullName,
        changeReason: 'User signed in',
      });
    }

    const tenant = user.tenantId ? await this.getTenantById(user.tenantId) : null;
    return { token, user: { ...user, lastLoginAt: now }, tenant };
  }

  // ---------- PLANS ----------
  async listPlans(): Promise<SubscriptionPlan[]> {
    const rows = await this.db.query('SELECT * FROM subscription_plans ORDER BY price_monthly_inr ASC');
    return rows.map(mapPlan);
  }

  async createPlan(ctx: RequestContext, input: Partial<SubscriptionPlan> & { code: string; name: string }): Promise<SubscriptionPlan> {
    requirePermission(ctx, 'platform.manage');
    const id = generateId();
    const now = utcNow();
    await this.db.execute(
      `INSERT INTO subscription_plans (
        id, code, name, description, price_monthly_inr, price_yearly_inr,
        storage_quota_mb, max_doctors, max_services, max_staff,
        custom_domain_enabled, appointments_enabled, analytics_enabled,
        approval_workflow_enabled, is_active, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id, input.code, input.name, input.description ?? '',
        input.priceMonthlyInr ?? 0, input.priceYearlyInr ?? 0,
        input.storageQuotaMb ?? 500, input.maxDoctors ?? 15, input.maxServices ?? 30, input.maxStaff ?? 10,
        input.customDomainEnabled ? 1 : 0, input.appointmentsEnabled !== false ? 1 : 0,
        input.analyticsEnabled ? 1 : 0, input.approvalWorkflowEnabled !== false ? 1 : 0,
        input.isActive !== false ? 1 : 0, now, now,
      ]
    );
    const row = await this.db.queryOne('SELECT * FROM subscription_plans WHERE id = ?', [id]);
    return mapPlan(row!);
  }

  // ---------- TENANTS ----------
  async listTenants(): Promise<Tenant[]> {
    const rows = await this.db.query('SELECT * FROM tenants ORDER BY created_at DESC');
    return rows.map(mapTenant);
  }

  async getTenantById(id: string): Promise<Tenant | null> {
    const row = await this.db.queryOne('SELECT * FROM tenants WHERE id = ?', [id]);
    return row ? mapTenant(row) : null;
  }

  async getTenantBySlugOrDomain(identifier: string): Promise<Tenant | null> {
    const clean = identifier.trim().toLowerCase().replace(/^www\./, '');
    const row = await this.db.queryOne(
      'SELECT * FROM tenants WHERE LOWER(slug) = ? OR LOWER(subdomain) = ? OR LOWER(REPLACE(COALESCE(primary_domain, \'\'), \'www.\', \'\')) = ? LIMIT 1',
      [clean, clean, clean]
    );
    return row ? mapTenant(row) : null;
  }

  async getPlatformOverview(ctx: RequestContext) {
    requirePermission(ctx, 'platform.manage');
    const tenants = await this.listTenants();
    const plans = await this.listPlans();
    const usersCount = await this.db.queryOne<{ cnt: number }>('SELECT COUNT(*) as cnt FROM users');
    const doctorsCount = await this.db.queryOne<{ cnt: number }>('SELECT COUNT(*) as cnt FROM doctors');
    const appointmentsCount = await this.db.queryOne<{ cnt: number }>('SELECT COUNT(*) as cnt FROM appointments');
    const auditCount = await this.db.queryOne<{ cnt: number }>('SELECT COUNT(*) as cnt FROM audit_events');
    const activeSupervisors = await this.db.queryOne<{ cnt: number }>(
      "SELECT COUNT(*) as cnt FROM users WHERE supervisor_slot IN (1,2) AND status != 'suspended'"
    );
    return {
      totalTenants: tenants.length,
      activeTenants: tenants.filter((t) => t.status === 'active').length,
      trialTenants: tenants.filter((t) => t.status === 'trial').length,
      suspendedTenants: tenants.filter((t) => t.status === 'suspended').length,
      totalUsers: Number(usersCount?.cnt ?? 0),
      totalDoctors: Number(doctorsCount?.cnt ?? 0),
      totalAppointments: Number(appointmentsCount?.cnt ?? 0),
      totalAuditEvents: Number(auditCount?.cnt ?? 0),
      activeSupervisors: Number(activeSupervisors?.cnt ?? 0),
      plans,
      tenants,
    };
  }

  async createTenant(ctx: RequestContext, input: Record<string, unknown>): Promise<{ tenant: Tenant; admin?: User }> {
    requirePermission(ctx, 'platform.manage');
    const id = generateId();
    const now = utcNow();
    const slug = slugify(String(input.slug));
    const subdomain = slugify(String(input.subdomain || slug));

    await this.db.transaction(async (tx) => {
      await tx.execute(
        `INSERT INTO tenants (
          id, slug, name, legal_name, tagline, description, registration_number,
          primary_domain, subdomain, status, plan_id, timezone, currency,
          approval_mode, storage_quota_mb, show_prices_publicly,
          phone, emergency_phone, email, address, city, state, pincode,
          country, working_hours, seo_defaults_json, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id, slug, String(input.name), String(input.legalName ?? input.name),
          String(input.tagline ?? ''), String(input.description ?? ''), String(input.registrationNumber ?? ''),
          input.primaryDomain ? String(input.primaryDomain) : null, subdomain,
          String(input.status ?? 'active'), String(input.planId),
          String(input.timezone ?? 'Asia/Kolkata'), String(input.currency ?? 'INR'),
          'hybrid', 1024, 1,
          String(input.phone ?? ''), String(input.emergencyPhone ?? ''), String(input.email ?? ''),
          String(input.address ?? ''), String(input.city ?? ''), String(input.state ?? ''),
          String(input.pincode ?? ''), 'India', 'Mon-Sat: 8:00 AM - 8:00 PM',
          JSON.stringify({ metaTitle: String(input.name), metaDescription: String(input.tagline ?? ''), keywords: [] }),
          now, now,
        ]
      );

      // Default theme for the new tenant
      await tx.execute(
        `INSERT INTO theme_configs (
          id, tenant_id, preset_name, primary_color, secondary_color, accent_color,
          background_color, surface_color, text_color, is_draft, version_number, published_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 1, ?, ?)`,
        [generateId(), id, 'Clinical Calm', '#0F766E', '#0E7490', '#0EA5E9', '#F8FAFC', '#FFFFFF', '#0F172A', now, now]
      );
    });

    const tenant = (await this.getTenantById(id))!;
    let admin: User | undefined;

    if (input.adminEmail && input.adminPassword) {
      const adminId = generateId();
      const pwHash = await hashPassword(String(input.adminPassword));
      await this.db.execute(
        `INSERT INTO users (id, tenant_id, email, password_hash, full_name, role, permissions_json, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 'hospital_admin', ?, 'active', ?, ?)`,
        [
          adminId, id, String(input.adminEmail).toLowerCase(), pwHash,
          String(input.adminName ?? `${tenant.name} Admin`),
          JSON.stringify(ROLE_DEFAULT_PERMISSIONS.hospital_admin), now, now,
        ]
      );
      const adminRow = await this.db.queryOne('SELECT * FROM users WHERE id = ?', [adminId]);
      admin = mapUser(adminRow!);
    }

    await this.audit.record(this.db, {
      ctx: { ...ctx, tenantId: id },
      actionType: 'create',
      entityType: 'tenant',
      entityId: id,
      entityDisplayName: tenant.name,
      newValues: tenant as unknown as Record<string, unknown>,
      changeReason: 'Tenant registered by Platform Super Admin',
    });

    return { tenant, admin };
  }

  async updateTenant(ctx: RequestContext, tenantId: string, patch: Record<string, unknown>): Promise<Tenant> {
    requireTenantMatch(ctx, tenantId);
    if (ctx.userRole !== 'platform_super_admin') {
      requirePermission(ctx, 'hospital.edit');
    }
    const existing = await this.getTenantById(tenantId);
    if (!existing) throw new NotFoundError('Tenant not found');

    // Optimistic locking check to prevent concurrent silent overwrites
    if (patch.expectedVersion !== undefined && Number(patch.expectedVersion) !== (existing.versionNumber ?? 1)) {
      throw new ConflictError(
        `This hospital profile was modified by another user (current version v${existing.versionNumber ?? 1}, your version v${patch.expectedVersion}). Please reload and try again.`
      );
    }

    const now = utcNow();
    const nextVersion = (existing.versionNumber ?? 1) + 1;
    const next: Tenant = {
      ...existing,
      name: (patch.name as string) ?? existing.name,
      displayName: (patch.displayName as string) ?? existing.displayName ?? existing.name,
      legalName: (patch.legalName as string) ?? existing.legalName,
      tagline: (patch.tagline as string) ?? existing.tagline,
      description: (patch.description as string) ?? existing.description,
      registrationNumber: (patch.registrationNumber as string) ?? existing.registrationNumber,
      primaryDomain: patch.primaryDomain !== undefined ? (patch.primaryDomain as string | null) : existing.primaryDomain,
      status: ctx.userRole === 'platform_super_admin' && patch.status ? (patch.status as Tenant['status']) : existing.status,
      planId: ctx.userRole === 'platform_super_admin' && patch.planId ? (patch.planId as string) : existing.planId,
      timezone: (patch.timezone as string) ?? existing.timezone,
      currency: (patch.currency as string) ?? existing.currency,
      approvalMode: (patch.approvalMode as Tenant['approvalMode']) ?? existing.approvalMode,
      storageQuotaMb: ctx.userRole === 'platform_super_admin' && patch.storageQuotaMb ? Number(patch.storageQuotaMb) : existing.storageQuotaMb,
      showPricesPublicly: patch.showPricesPublicly !== undefined ? Boolean(patch.showPricesPublicly) : existing.showPricesPublicly,
      phone: (patch.phone as string) ?? existing.phone,
      emergencyPhone: (patch.emergencyPhone as string) ?? existing.emergencyPhone,
      email: (patch.email as string) ?? existing.email,
      address: (patch.address as string) ?? existing.address,
      city: (patch.city as string) ?? existing.city,
      state: (patch.state as string) ?? existing.state,
      pincode: (patch.pincode as string) ?? existing.pincode,
      workingHours: (patch.workingHours as string) ?? existing.workingHours,
      logoUrl: patch.logoUrl !== undefined ? (patch.logoUrl as string | null) : existing.logoUrl,
      faviconUrl: patch.faviconUrl !== undefined ? (patch.faviconUrl as string | null) : existing.faviconUrl,
      heroBannerUrl: patch.heroBannerUrl !== undefined ? (patch.heroBannerUrl as string | null) : existing.heroBannerUrl,
      websiteUrl: patch.websiteUrl !== undefined ? (patch.websiteUrl as string | null) : existing.websiteUrl,
      googleMapsUrl: patch.googleMapsUrl !== undefined ? (patch.googleMapsUrl as string | null) : existing.googleMapsUrl,
      hospitalType: (patch.hospitalType as string) ?? existing.hospitalType,
      emergencyServicesInfo: (patch.emergencyServicesInfo as string) ?? existing.emergencyServicesInfo,
      facilities: (patch.facilities as string[]) ?? existing.facilities ?? [],
      infrastructure: (patch.infrastructure as string[]) ?? existing.infrastructure ?? [],
      insuranceInfo: (patch.insuranceInfo as string) ?? existing.insuranceInfo ?? '',
      vision: (patch.vision as string) ?? existing.vision,
      mission: (patch.mission as string) ?? existing.mission,
      foundedYear: patch.foundedYear !== undefined ? (patch.foundedYear as number | null) : existing.foundedYear,
      bedCount: patch.bedCount !== undefined ? (patch.bedCount as number | null) : existing.bedCount,
      socialLinks: (patch.socialLinks as Record<string, string>) ?? existing.socialLinks,
      seoDefaults: (patch.seoDefaults as Tenant['seoDefaults']) ?? existing.seoDefaults,
      versionNumber: nextVersion,
      updatedAt: now,
    };

    await this.db.execute(
      `UPDATE tenants SET
        name=?, display_name=?, legal_name=?, tagline=?, description=?, registration_number=?,
        primary_domain=?, status=?, plan_id=?, timezone=?, currency=?,
        approval_mode=?, storage_quota_mb=?, show_prices_publicly=?,
        phone=?, emergency_phone=?, email=?, address=?, city=?, state=?, pincode=?,
        working_hours=?, logo_url=?, favicon_url=?, hero_banner_url=?, website_url=?, google_maps_url=?,
        hospital_type=?, emergency_services_info=?, facilities_json=?, infrastructure_json=?, insurance_info=?,
        vision=?, mission=?, founded_year=?, bed_count=?, social_links_json=?, seo_defaults_json=?,
        version_number=?, updated_at=?
       WHERE id=?`,
      [
        next.name, next.displayName ?? next.name, next.legalName, next.tagline, next.description, next.registrationNumber,
        next.primaryDomain, next.status, next.planId, next.timezone, next.currency,
        next.approvalMode, next.storageQuotaMb, next.showPricesPublicly ? 1 : 0,
        next.phone, next.emergencyPhone, next.email, next.address, next.city, next.state, next.pincode,
        next.workingHours, next.logoUrl, next.faviconUrl, next.heroBannerUrl ?? null, next.websiteUrl ?? null, next.googleMapsUrl ?? null,
        next.hospitalType ?? 'Multispeciality Hospital', next.emergencyServicesInfo ?? '',
        JSON.stringify(next.facilities ?? []), JSON.stringify(next.infrastructure ?? []), next.insuranceInfo ?? '',
        next.vision, next.mission, next.foundedYear, next.bedCount,
        JSON.stringify(next.socialLinks), JSON.stringify(next.seoDefaults), nextVersion, now, tenantId,
      ]
    );

    await this.audit.record(this.db, {
      ctx: { ...ctx, tenantId },
      actionType: 'update',
      entityType: 'hospital_profile',
      entityId: tenantId,
      entityDisplayName: next.name,
      previousValues: existing as unknown as Record<string, unknown>,
      newValues: next as unknown as Record<string, unknown>,
      changeReason: String(patch.changeReason ?? 'Updated hospital profile'),
    });

    return next;
  }

  // ---------- SUPERVISORS (EXACTLY TWO PER HOSPITAL) & USERS ----------
  async listTenantUsers(ctx: RequestContext, tenantId: string): Promise<User[]> {
    requireTenantMatch(ctx, tenantId);
    const rows = await this.db.query(
      'SELECT * FROM users WHERE tenant_id = ? ORDER BY supervisor_slot ASC, created_at ASC',
      [tenantId]
    );
    return rows.map(mapUser);
  }

  async getSupervisors(ctx: RequestContext, tenantId: string): Promise<{ slot1: User | null; slot2: User | null; history: User[] }> {
    requireTenantMatch(ctx, tenantId);
    const rows = await this.db.query(
      "SELECT * FROM users WHERE tenant_id = ? AND role IN ('supervisor_1', 'supervisor_2') ORDER BY updated_at DESC",
      [tenantId]
    );
    const all = rows.map(mapUser);
    const slot1 = all.find((u) => u.supervisorSlot === 1 && u.status === 'active') ?? all.find((u) => u.supervisorSlot === 1 && u.status === 'disabled') ?? null;
    const slot2 = all.find((u) => u.supervisorSlot === 2 && u.status === 'active') ?? all.find((u) => u.supervisorSlot === 2 && u.status === 'disabled') ?? null;
    return { slot1, slot2, history: all.filter((u) => u.status === 'suspended' || (u.id !== slot1?.id && u.id !== slot2?.id)) };
  }

  private assertHospitalAdminOnly(ctx: RequestContext, tenantId: string, actionLabel: string): void {
    requireTenantMatch(ctx, tenantId);
    if (ctx.userRole !== 'hospital_admin') {
      throw new ForbiddenError(`Only the Hospital Admin for this hospital can ${actionLabel}.`);
    }
  }

  async disableSupervisor(ctx: RequestContext, targetUserId: string, reason: string): Promise<User> {
    const row = await this.db.queryOne('SELECT * FROM users WHERE id = ?', [targetUserId]);
    if (!row) throw new NotFoundError('Supervisor not found');
    const existing = mapUser(row);
    if (!existing.tenantId || !isSupervisorRole(existing.role)) {
      throw new ValidationError('Target user is not a hospital supervisor');
    }
    this.assertHospitalAdminOnly(ctx, existing.tenantId, 'disable a supervisor');
    if (ctx.userId === targetUserId) {
      throw new ForbiddenError('Users cannot disable their own account');
    }
    if (!reason || reason.trim().length < 3) {
      throw new ValidationError('A clear reason is required to disable a supervisor');
    }
    const now = utcNow();
    const nextTokenVersion = (existing.tokenVersion ?? 1) + 1;
    await this.db.execute(
      `UPDATE users SET status = 'disabled', token_version = ?, disabled_reason = ?, disabled_at = ?, disabled_by = ?, updated_at = ?
       WHERE id = ? AND tenant_id = ?`,
      [nextTokenVersion, reason.trim(), now, ctx.userId, now, targetUserId, existing.tenantId]
    );
    const updated = mapUser((await this.db.queryOne('SELECT * FROM users WHERE id = ?', [targetUserId]))!);

    await this.audit.record(this.db, {
      ctx: { ...ctx, tenantId: existing.tenantId },
      actionType: 'suspend',
      entityType: 'supervisor_lifecycle',
      entityId: targetUserId,
      entityDisplayName: `${existing.fullName} (Slot ${existing.supervisorSlot ?? '?'})`,
      previousValues: { status: existing.status, tokenVersion: existing.tokenVersion ?? 1 },
      newValues: { status: 'disabled', tokenVersion: nextTokenVersion, disabledReason: reason.trim(), sessionsRevoked: true },
      changeReason: reason.trim(),
    });
    return updated;
  }

  async reactivateSupervisor(ctx: RequestContext, targetUserId: string, reason = 'Reactivated by Hospital Admin'): Promise<User> {
    const row = await this.db.queryOne('SELECT * FROM users WHERE id = ?', [targetUserId]);
    if (!row) throw new NotFoundError('Supervisor not found');
    const existing = mapUser(row);
    if (!existing.tenantId || !isSupervisorRole(existing.role)) {
      throw new ValidationError('Target user is not a hospital supervisor');
    }
    this.assertHospitalAdminOnly(ctx, existing.tenantId, 'reactivate a supervisor');
    const now = utcNow();
    const nextTokenVersion = (existing.tokenVersion ?? 1) + 1;
    await this.db.execute(
      `UPDATE users SET status = 'active', token_version = ?, disabled_reason = NULL, disabled_at = NULL, disabled_by = NULL, updated_at = ?
       WHERE id = ? AND tenant_id = ?`,
      [nextTokenVersion, now, targetUserId, existing.tenantId]
    );
    const updated = mapUser((await this.db.queryOne('SELECT * FROM users WHERE id = ?', [targetUserId]))!);

    await this.audit.record(this.db, {
      ctx: { ...ctx, tenantId: existing.tenantId },
      actionType: 'activate',
      entityType: 'supervisor_lifecycle',
      entityId: targetUserId,
      entityDisplayName: `${existing.fullName} (Slot ${existing.supervisorSlot ?? '?'})`,
      previousValues: { status: existing.status },
      newValues: { status: 'active' },
      changeReason: reason,
    });
    return updated;
  }

  async replaceSupervisorById(
    ctx: RequestContext,
    targetUserId: string,
    input: { fullName: string; email: string; phone?: string | null; password?: string; reason?: string }
  ): Promise<User> {
    const row = await this.db.queryOne('SELECT * FROM users WHERE id = ?', [targetUserId]);
    if (!row) throw new NotFoundError('Supervisor not found');
    const existing = mapUser(row);
    if (!existing.tenantId || !existing.supervisorSlot || !isSupervisorRole(existing.role)) {
      throw new ValidationError('Target user does not occupy a supervisor position');
    }
    this.assertHospitalAdminOnly(ctx, existing.tenantId, 'replace a supervisor');
    return this.assignOrReplaceSupervisor(ctx, existing.tenantId, {
      slot: existing.supervisorSlot,
      fullName: input.fullName,
      email: input.email,
      phone: input.phone,
      password: input.password,
      reason: input.reason ?? `Replaced ${existing.fullName}`,
    });
  }

  async assignOrReplaceSupervisor(
    ctx: RequestContext,
    tenantId: string,
    input: {
      slot: number;
      fullName: string;
      email: string;
      phone?: string | null;
      password?: string;
      permissions?: string[];
      reason?: string;
    }
  ): Promise<User> {
    requireTenantMatch(ctx, tenantId);
    requirePermission(ctx, 'supervisors.manage');

    if (input.slot !== 1 && input.slot !== 2) {
      throw new ConflictError('Every hospital can have strictly two supervisor positions: slot 1 and slot 2 only. A third supervisor cannot be created.');
    }

    const slot = input.slot as SupervisorSlot;
    const role: Role = slot === 1 ? 'supervisor_1' : 'supervisor_2';
    const sanitizedPermissions = (input.permissions ?? DEFAULT_SUPERVISOR_PERMISSIONS).filter(
      (p): p is PermissionKey => !FORBIDDEN_SUPERVISOR_PERMISSIONS.includes(p as PermissionKey)
    );
    const now = utcNow();
    const email = input.email.trim().toLowerCase();

    const previous = await this.db.queryOne(
      "SELECT * FROM users WHERE tenant_id = ? AND supervisor_slot = ? AND status != 'suspended' LIMIT 1",
      [tenantId, slot]
    );
    const previousUser = previous ? mapUser(previous) : null;

    const newUserId = generateId();
    const passwordHash = await hashPassword(input.password ?? 'Supervisor@2026!');

    await this.db.transaction(async (tx) => {
      if (previousUser) {
        // Suspend previous supervisor to preserve all their historical audit events under their original user ID
        await tx.execute(
          "UPDATE users SET status = 'suspended', supervisor_slot = NULL, updated_at = ? WHERE id = ?",
          [now, previousUser.id]
        );
      }

      const existingSameEmail = await tx.queryOne(
        'SELECT * FROM users WHERE tenant_id = ? AND LOWER(email) = ? LIMIT 1',
        [tenantId, email]
      );

      if (existingSameEmail) {
        await tx.execute(
          `UPDATE users SET full_name = ?, phone = ?, role = ?, supervisor_slot = ?, permissions_json = ?, status = 'active', updated_at = ?
           WHERE id = ?`,
          [input.fullName, input.phone ?? null, role, slot, JSON.stringify(sanitizedPermissions), now, String(existingSameEmail.id)]
        );
      } else {
        await tx.execute(
          `INSERT INTO users (id, tenant_id, email, password_hash, full_name, phone, role, supervisor_slot, permissions_json, status, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)`,
          [newUserId, tenantId, email, passwordHash, input.fullName, input.phone ?? null, role, slot, JSON.stringify(sanitizedPermissions), now, now]
        );
      }
    });

    const savedRow = await this.db.queryOne(
      'SELECT * FROM users WHERE tenant_id = ? AND LOWER(email) = ? LIMIT 1',
      [tenantId, email]
    );
    const savedUser = mapUser(savedRow!);

    await this.audit.record(this.db, {
      ctx: { ...ctx, tenantId },
      actionType: previousUser ? 'replace_supervisor' : 'assign_supervisor',
      entityType: 'supervisor_slot',
      entityId: `${tenantId}:slot_${slot}`,
      entityDisplayName: `Supervisor ${slot} (${savedUser.fullName})`,
      previousValues: previousUser ? { id: previousUser.id, fullName: previousUser.fullName, email: previousUser.email, slot } : null,
      newValues: { id: savedUser.id, fullName: savedUser.fullName, email: savedUser.email, slot, permissions: savedUser.permissions },
      changeReason: input.reason ?? (previousUser ? `Replaced Supervisor ${slot}` : `Assigned Supervisor ${slot}`),
    });

    return savedUser;
  }

  async updateUserPermissions(
    ctx: RequestContext,
    tenantId: string,
    targetUserId: string,
    input: { permissions: string[]; status?: User['status']; reason?: string }
  ): Promise<User> {
    requireTenantMatch(ctx, tenantId);
    requirePermission(ctx, 'supervisors.manage');

    if (ctx.userId === targetUserId && isSupervisorRole(ctx.userRole)) {
      throw new ForbiddenError('Supervisors cannot modify their own permissions');
    }

    const row = await this.db.queryOne('SELECT * FROM users WHERE id = ? AND tenant_id = ?', [targetUserId, tenantId]);
    if (!row) throw new NotFoundError('User not found');
    const existing = mapUser(row);

    const sanitized = isSupervisorRole(existing.role)
      ? input.permissions.filter((p): p is PermissionKey => !FORBIDDEN_SUPERVISOR_PERMISSIONS.includes(p as PermissionKey))
      : (input.permissions as PermissionKey[]);

    const nextStatus = input.status ?? existing.status;
    const now = utcNow();
    await this.db.execute(
      'UPDATE users SET permissions_json = ?, status = ?, updated_at = ? WHERE id = ? AND tenant_id = ?',
      [JSON.stringify(sanitized), nextStatus, now, targetUserId, tenantId]
    );

    const updated = { ...existing, permissions: sanitized, status: nextStatus, updatedAt: now };

    await this.audit.record(this.db, {
      ctx: { ...ctx, tenantId },
      actionType: 'permission_change',
      entityType: 'user_permissions',
      entityId: targetUserId,
      entityDisplayName: existing.fullName,
      previousValues: { permissions: existing.permissions, status: existing.status },
      newValues: { permissions: sanitized, status: nextStatus },
      changeReason: input.reason ?? 'Updated user permissions',
    });

    return updated;
  }

  // ---------- APPROVAL HELPER ----------
  private async shouldRequireApproval(ctx: RequestContext, tenantId: string, moduleKey: string): Promise<boolean> {
    if (!isSupervisorRole(ctx.userRole)) return false;
    const tenant = await this.getTenantById(tenantId);
    if (!tenant) return false;
    if (tenant.approvalMode === 'direct') return false;
    if (tenant.approvalMode === 'approval_required') return true;
    return SENSITIVE_MODULES.has(moduleKey);
  }

  private async createApprovalRequest(
    ctx: RequestContext,
    tenantId: string,
    entityType: string,
    entityId: string,
    entityDisplayName: string,
    actionType: ApprovalRequest['actionType'],
    proposedChanges: Record<string, unknown>,
    previousSnapshot: Record<string, unknown> | null
  ): Promise<ApprovalRequest> {
    const id = generateId();
    const now = utcNow();
    await this.db.execute(
      `INSERT INTO approval_requests (
        id, tenant_id, entity_type, entity_id, entity_display_name,
        action_type, proposed_changes_json, previous_snapshot_json,
        submitted_by_user_id, submitted_by_name, submitted_by_role, status, submitted_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'submitted', ?)`,
      [
        id, tenantId, entityType, entityId, entityDisplayName, actionType,
        JSON.stringify(proposedChanges), previousSnapshot ? JSON.stringify(previousSnapshot) : null,
        ctx.userId, ctx.userName, ctx.userRole, now,
      ]
    );
    await this.audit.record(this.db, {
      ctx: { ...ctx, tenantId },
      actionType: 'submit',
      entityType,
      entityId,
      entityDisplayName,
      previousValues: previousSnapshot,
      newValues: proposedChanges,
      approvalStatus: 'submitted',
      changeReason: 'Submitted for Hospital Admin approval',
    });
    const row = await this.db.queryOne('SELECT * FROM approval_requests WHERE id = ?', [id]);
    return mapApproval(row!);
  }

  async listApprovals(ctx: RequestContext, tenantId: string): Promise<ApprovalRequest[]> {
    requireTenantMatch(ctx, tenantId);
    const rows = await this.db.query(
      'SELECT * FROM approval_requests WHERE tenant_id = ? ORDER BY submitted_at DESC LIMIT 100',
      [tenantId]
    );
    return rows.map(mapApproval);
  }

  async reviewApproval(
    ctx: RequestContext,
    tenantId: string,
    approvalId: string,
    decision: 'approved' | 'rejected',
    reason = ''
  ): Promise<ApprovalRequest> {
    requireTenantMatch(ctx, tenantId);
    requirePermission(ctx, 'approvals.review');
    const row = await this.db.queryOne('SELECT * FROM approval_requests WHERE id = ? AND tenant_id = ?', [approvalId, tenantId]);
    if (!row) throw new NotFoundError('Approval request not found');
    const req = mapApproval(row);
    if (req.status !== 'submitted' && req.status !== 'under_review') {
      throw new ConflictError('Approval request has already been reviewed');
    }

    const now = utcNow();
    if (decision === 'approved') {
      // Apply approved changes directly to target table
      if (req.entityType === 'doctor' || req.entityType === 'pricing') {
        await this.applyEntitySnapshot(tenantId, req.entityType === 'pricing' ? 'doctor' : 'doctor', req.entityId, {
          ...(req.previousSnapshot ?? {}),
          ...req.proposedChanges,
          approvalStatus: 'published',
        });
      } else if (req.entityType === 'service') {
        await this.applyEntitySnapshot(tenantId, 'service', req.entityId, {
          ...(req.previousSnapshot ?? {}),
          ...req.proposedChanges,
          approvalStatus: 'published',
        });
      } else if (req.entityType === 'certificate') {
        await this.applyEntitySnapshot(tenantId, 'certificate', req.entityId, {
          ...(req.previousSnapshot ?? {}),
          ...req.proposedChanges,
          approvalStatus: 'published',
        });
      }
    }

    await this.db.execute(
      `UPDATE approval_requests SET status = ?, reviewed_by_user_id = ?, reviewed_by_name = ?, review_reason = ?, reviewed_at = ?
       WHERE id = ? AND tenant_id = ?`,
      [decision, ctx.userId, ctx.userName, reason, now, approvalId, tenantId]
    );

    await this.audit.record(this.db, {
      ctx: { ...ctx, tenantId },
      actionType: decision === 'approved' ? 'approve' : 'reject',
      entityType: req.entityType,
      entityId: req.entityId,
      entityDisplayName: req.entityDisplayName,
      previousValues: req.previousSnapshot,
      newValues: decision === 'approved' ? { ...(req.previousSnapshot ?? {}), ...req.proposedChanges } : null,
      approvalStatus: decision === 'approved' ? 'published' : 'rejected',
      changeReason: reason || `${decision === 'approved' ? 'Approved' : 'Rejected'} by ${ctx.userName}`,
    });

    const updatedRow = await this.db.queryOne('SELECT * FROM approval_requests WHERE id = ?', [approvalId]);
    return mapApproval(updatedRow!);
  }

  // ---------- DEPARTMENTS ----------
  async listDepartments(tenantId: string): Promise<Department[]> {
    const rows = await this.db.query(
      'SELECT * FROM departments WHERE tenant_id = ? ORDER BY display_order ASC, name ASC',
      [tenantId]
    );
    return rows.map(mapDepartment);
  }

  async createDepartment(ctx: RequestContext, tenantId: string, input: Record<string, unknown>): Promise<Department> {
    requireTenantMatch(ctx, tenantId);
    requirePermission(ctx, 'departments.edit');
    const id = generateId();
    const now = utcNow();
    const slug = slugify(String(input.slug || input.name));
    await this.db.execute(
      `INSERT INTO departments (id, tenant_id, name, slug, description, icon, head_doctor_name, image_url, display_order, is_active, approval_status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'published', ?, ?)`,
      [
        id, tenantId, String(input.name), slug, String(input.description ?? ''),
        String(input.icon ?? 'Stethoscope'), input.headDoctorName ? String(input.headDoctorName) : null,
        input.imageUrl ? String(input.imageUrl) : null, Number(input.displayOrder ?? 0),
        input.isActive !== false ? 1 : 0, now, now,
      ]
    );
    const created = mapDepartment((await this.db.queryOne('SELECT * FROM departments WHERE id = ?', [id]))!);
    await this.audit.record(this.db, {
      ctx: { ...ctx, tenantId },
      actionType: 'create',
      entityType: 'department',
      entityId: id,
      entityDisplayName: created.name,
      newValues: created as unknown as Record<string, unknown>,
      changeReason: String(input.changeReason ?? 'Created department'),
    });
    return created;
  }

  // ---------- DOCTORS ----------
  async listDoctors(tenantId: string, filters: { search?: string; departmentId?: string; speciality?: string } = {}): Promise<Doctor[]> {
    const clauses = ['tenant_id = ?'];
    const params: unknown[] = [tenantId];
    if (filters.departmentId) {
      clauses.push('department_id = ?');
      params.push(filters.departmentId);
    }
    if (filters.speciality) {
      clauses.push('LOWER(speciality) LIKE ?');
      params.push(`%${filters.speciality.toLowerCase()}%`);
    }
    if (filters.search) {
      const q = `%${filters.search.toLowerCase()}%`;
      clauses.push('(LOWER(full_name) LIKE ? OR LOWER(speciality) LIKE ? OR LOWER(qualifications) LIKE ?)');
      params.push(q, q, q);
    }
    const rows = await this.db.query(`SELECT * FROM doctors WHERE ${clauses.join(' AND ')} ORDER BY is_featured DESC, full_name ASC`, params);
    return rows.map(mapDoctor);
  }

  async getDoctor(tenantId: string, idOrSlug: string): Promise<Doctor | null> {
    const row = await this.db.queryOne(
      'SELECT * FROM doctors WHERE tenant_id = ? AND (id = ? OR slug = ?) LIMIT 1',
      [tenantId, idOrSlug, idOrSlug]
    );
    return row ? mapDoctor(row) : null;
  }

  async createDoctor(ctx: RequestContext, tenantId: string, input: Record<string, unknown>): Promise<Doctor> {
    requireTenantMatch(ctx, tenantId);
    requirePermission(ctx, 'doctors.edit');
    const id = generateId();
    const now = utcNow();
    const slug = `${slugify(String(input.fullName))}-${id.slice(0, 6)}`;
    await this.db.execute(
      `INSERT INTO doctors (
        id, tenant_id, department_id, full_name, slug, designation, qualifications,
        registration_number, speciality, sub_speciality, experience_years, languages_json,
        biography, expertise_json, awards_json, publications_json, profile_image_url,
        consultation_fee, follow_up_fee, online_consultation_fee, consultation_duration_minutes,
        is_featured, is_active, approval_status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'published', ?, ?)`,
      [
        id, tenantId, input.departmentId ? String(input.departmentId) : null,
        String(input.fullName), slug, String(input.designation), String(input.qualifications),
        String(input.registrationNumber ?? ''), String(input.speciality), String(input.subSpeciality ?? ''),
        Number(input.experienceYears ?? 0), JSON.stringify(input.languages ?? ['English', 'Hindi']),
        String(input.biography ?? ''), JSON.stringify(input.expertise ?? []),
        JSON.stringify(input.awards ?? []), JSON.stringify(input.publications ?? []),
        input.profileImageUrl ? String(input.profileImageUrl) : null,
        Number(input.consultationFee ?? 0), Number(input.followUpFee ?? 0),
        Number(input.onlineConsultationFee ?? 0), Number(input.consultationDurationMinutes ?? 20),
        input.isFeatured ? 1 : 0, input.isActive !== false ? 1 : 0, now, now,
      ]
    );

    // Default Mon-Sat morning schedule so appointments work immediately
    for (let day = 1; day <= 6; day++) {
      await this.db.execute(
        `INSERT INTO doctor_schedules (id, tenant_id, doctor_id, day_of_week, start_time, end_time, break_start, break_end, slot_duration_minutes, consultation_type, is_active)
         VALUES (?, ?, ?, ?, '09:00', '17:00', '13:00', '14:00', ?, 'both', 1)`,
        [generateId(), tenantId, id, day, Number(input.consultationDurationMinutes ?? 20)]
      );
    }

    const created = mapDepartmentOrDoctor(await this.db.queryOne('SELECT * FROM doctors WHERE id = ?', [id]));
    await this.audit.record(this.db, {
      ctx: { ...ctx, tenantId },
      actionType: 'create',
      entityType: 'doctor',
      entityId: id,
      entityDisplayName: created.fullName,
      newValues: created as unknown as Record<string, unknown>,
      changeReason: String(input.changeReason ?? 'Added doctor profile'),
    });
    return created;
  }

  async updateDoctor(
    ctx: RequestContext,
    tenantId: string,
    doctorId: string,
    patch: Record<string, unknown>
  ): Promise<{ doctor: Doctor; pendingApproval?: ApprovalRequest }> {
    requireTenantMatch(ctx, tenantId);
    requirePermission(ctx, 'doctors.edit');
    const existing = await this.getDoctor(tenantId, doctorId);
    if (!existing) throw new NotFoundError('Doctor not found');

    const feeChanged =
      (patch.consultationFee !== undefined && Number(patch.consultationFee) !== existing.consultationFee) ||
      (patch.followUpFee !== undefined && Number(patch.followUpFee) !== existing.followUpFee) ||
      (patch.onlineConsultationFee !== undefined && Number(patch.onlineConsultationFee) !== existing.onlineConsultationFee);

    if (feeChanged && isSupervisorRole(ctx.userRole) && !ctx.permissions.includes('pricing.edit')) {
      // Allow submitting for approval when pricing.edit is not directly granted
      const approval = await this.createApprovalRequest(
        ctx, tenantId, 'pricing', doctorId, existing.fullName, 'update', patch,
        existing as unknown as Record<string, unknown>
      );
      return { doctor: existing, pendingApproval: approval };
    }

    if (feeChanged && (await this.shouldRequireApproval(ctx, tenantId, 'pricing'))) {
      const approval = await this.createApprovalRequest(
        ctx, tenantId, 'doctor', doctorId, existing.fullName, 'update', patch,
        existing as unknown as Record<string, unknown>
      );
      return { doctor: existing, pendingApproval: approval };
    }

    const updated = await this.applyDoctorUpdate(tenantId, existing, patch);
    await this.audit.record(this.db, {
      ctx: { ...ctx, tenantId },
      actionType: 'update',
      entityType: 'doctor',
      entityId: doctorId,
      entityDisplayName: updated.fullName,
      previousValues: existing as unknown as Record<string, unknown>,
      newValues: updated as unknown as Record<string, unknown>,
      changeReason: String(patch.changeReason ?? 'Updated doctor profile'),
    });
    return { doctor: updated };
  }

  private async applyDoctorUpdate(tenantId: string, existing: Doctor, patch: Record<string, unknown>): Promise<Doctor> {
    const now = utcNow();
    const next: Doctor = {
      ...existing,
      departmentId: patch.departmentId !== undefined ? (patch.departmentId as string | null) : existing.departmentId,
      fullName: (patch.fullName as string) ?? existing.fullName,
      designation: (patch.designation as string) ?? existing.designation,
      qualifications: (patch.qualifications as string) ?? existing.qualifications,
      registrationNumber: (patch.registrationNumber as string) ?? existing.registrationNumber,
      speciality: (patch.speciality as string) ?? existing.speciality,
      subSpeciality: (patch.subSpeciality as string) ?? existing.subSpeciality,
      experienceYears: patch.experienceYears !== undefined ? Number(patch.experienceYears) : existing.experienceYears,
      languages: (patch.languages as string[]) ?? existing.languages,
      biography: (patch.biography as string) ?? existing.biography,
      expertise: (patch.expertise as string[]) ?? existing.expertise,
      awards: (patch.awards as string[]) ?? existing.awards,
      publications: (patch.publications as string[]) ?? existing.publications,
      profileImageUrl: patch.profileImageUrl !== undefined ? (patch.profileImageUrl as string | null) : existing.profileImageUrl,
      consultationFee: patch.consultationFee !== undefined ? Number(patch.consultationFee) : existing.consultationFee,
      followUpFee: patch.followUpFee !== undefined ? Number(patch.followUpFee) : existing.followUpFee,
      onlineConsultationFee: patch.onlineConsultationFee !== undefined ? Number(patch.onlineConsultationFee) : existing.onlineConsultationFee,
      consultationDurationMinutes: patch.consultationDurationMinutes !== undefined ? Number(patch.consultationDurationMinutes) : existing.consultationDurationMinutes,
      isFeatured: patch.isFeatured !== undefined ? Boolean(patch.isFeatured) : existing.isFeatured,
      isActive: patch.isActive !== undefined ? Boolean(patch.isActive) : existing.isActive,
      approvalStatus: (patch.approvalStatus as Doctor['approvalStatus']) ?? existing.approvalStatus,
      updatedAt: now,
    };

    await this.db.execute(
      `UPDATE doctors SET
        department_id=?, full_name=?, designation=?, qualifications=?, registration_number=?,
        speciality=?, sub_speciality=?, experience_years=?, languages_json=?,
        biography=?, expertise_json=?, awards_json=?, publications_json=?, profile_image_url=?,
        consultation_fee=?, follow_up_fee=?, online_consultation_fee=?, consultation_duration_minutes=?,
        is_featured=?, is_active=?, approval_status=?, updated_at=?
       WHERE id=? AND tenant_id=?`,
      [
        next.departmentId, next.fullName, next.designation, next.qualifications, next.registrationNumber,
        next.speciality, next.subSpeciality, next.experienceYears, JSON.stringify(next.languages),
        next.biography, JSON.stringify(next.expertise), JSON.stringify(next.awards), JSON.stringify(next.publications), next.profileImageUrl,
        next.consultationFee, next.followUpFee, next.onlineConsultationFee, next.consultationDurationMinutes,
        next.isFeatured ? 1 : 0, next.isActive ? 1 : 0, next.approvalStatus, now, existing.id, tenantId,
      ]
    );
    return next;
  }

  async deleteDoctor(ctx: RequestContext, tenantId: string, doctorId: string, reason = 'Removed doctor'): Promise<void> {
    requireTenantMatch(ctx, tenantId);
    requirePermission(ctx, 'doctors.edit');
    const existing = await this.getDoctor(tenantId, doctorId);
    if (!existing) throw new NotFoundError('Doctor not found');
    await this.db.execute('UPDATE doctors SET is_active = 0, updated_at = ? WHERE id = ? AND tenant_id = ?', [utcNow(), doctorId, tenantId]);
    await this.audit.record(this.db, {
      ctx: { ...ctx, tenantId },
      actionType: 'delete',
      entityType: 'doctor',
      entityId: doctorId,
      entityDisplayName: existing.fullName,
      previousValues: existing as unknown as Record<string, unknown>,
      newValues: { ...existing, isActive: false },
      changeReason: reason,
    });
  }

  // ---------- SCHEDULES & SLOTS ----------
  async getDoctorSchedules(tenantId: string, doctorId: string): Promise<DoctorSchedule[]> {
    const rows = await this.db.query(
      'SELECT * FROM doctor_schedules WHERE tenant_id = ? AND doctor_id = ? ORDER BY day_of_week ASC',
      [tenantId, doctorId]
    );
    return rows.map(mapSchedule);
  }

  async getAvailableSlots(tenantId: string, doctorId: string, dateStr: string): Promise<{ slots: Array<{ time: string; available: boolean }> }> {
    const date = new Date(`${dateStr}T00:00:00`);
    if (Number.isNaN(date.getTime())) throw new ValidationError('Invalid date format (expected YYYY-MM-DD)');
    const dayOfWeek = date.getDay();

    const scheduleRow = await this.db.queryOne(
      'SELECT * FROM doctor_schedules WHERE tenant_id = ? AND doctor_id = ? AND day_of_week = ? AND is_active = 1 LIMIT 1',
      [tenantId, doctorId, dayOfWeek]
    );
    if (!scheduleRow) return { slots: [] };

    const sched = mapSchedule(scheduleRow);
    const bookedRows = await this.db.query<{ slot_time: string }>(
      "SELECT slot_time FROM appointments WHERE tenant_id = ? AND doctor_id = ? AND appointment_date = ? AND status != 'cancelled'",
      [tenantId, doctorId, dateStr]
    );
    const bookedSet = new Set(bookedRows.map((b) => b.slot_time));

    const toMinutes = (hhmm: string) => {
      const [h, m] = hhmm.split(':').map(Number);
      return h * 60 + m;
    };
    const toHHMM = (mins: number) => `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;

    const start = toMinutes(sched.startTime);
    const end = toMinutes(sched.endTime);
    const breakStart = sched.breakStart ? toMinutes(sched.breakStart) : null;
    const breakEnd = sched.breakEnd ? toMinutes(sched.breakEnd) : null;
    const dur = Math.max(10, sched.slotDurationMinutes);

    const slots: Array<{ time: string; available: boolean }> = [];
    for (let t = start; t + dur <= end; t += dur) {
      if (breakStart !== null && breakEnd !== null && t >= breakStart && t < breakEnd) {
        continue;
      }
      const time = toHHMM(t);
      slots.push({ time, available: !bookedSet.has(time) });
    }
    return { slots };
  }

  // ---------- APPOINTMENTS ----------
  async bookAppointment(tenantId: string, input: Record<string, unknown>): Promise<Appointment> {
    const doctorId = String(input.doctorId);
    const doctor = await this.getDoctor(tenantId, doctorId);
    if (!doctor || !doctor.isActive) throw new NotFoundError('Selected doctor is not available');

    const dateStr = String(input.appointmentDate);
    const slotTime = String(input.slotTime);
    const consultationType = (input.consultationType === 'online' ? 'online' : 'in_person') as Appointment['consultationType'];
    const feeAmount = consultationType === 'online' && doctor.onlineConsultationFee > 0 ? doctor.onlineConsultationFee : doctor.consultationFee;

    const id = generateId();
    const bookingRef = `HOS-${dateStr.replace(/-/g, '').slice(2)}-${id.slice(0, 5).toUpperCase()}`;
    const now = utcNow();

    try {
      await this.db.transaction(async (tx) => {
        const conflict = await tx.queryOne(
          "SELECT id FROM appointments WHERE tenant_id = ? AND doctor_id = ? AND appointment_date = ? AND slot_time = ? AND status != 'cancelled' LIMIT 1",
          [tenantId, doctorId, dateStr, slotTime]
        );
        if (conflict) {
          throw new ConflictError('This time slot is already booked. Please choose another available slot.');
        }

        await tx.execute(
          `INSERT INTO appointments (
            id, tenant_id, booking_ref, department_id, doctor_id, consultation_type,
            appointment_date, slot_time, patient_name, patient_email, patient_phone,
            patient_age, patient_gender, reason, fee_amount, status, notes, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'confirmed', '', ?, ?)`,
          [
            id, tenantId, bookingRef, input.departmentId ? String(input.departmentId) : doctor.departmentId,
            doctorId, consultationType, dateStr, slotTime,
            String(input.patientName), String(input.patientEmail), String(input.patientPhone),
            input.patientAge !== undefined && input.patientAge !== null ? Number(input.patientAge) : null,
            input.patientGender ? String(input.patientGender) : null,
            String(input.reason ?? ''), feeAmount, now, now,
          ]
        );
      });
    } catch (err) {
      if (err instanceof ConflictError) throw err;
      if ((err as Error).message.toLowerCase().includes('unique')) {
        throw new ConflictError('This time slot was just booked by another patient. Please select another slot.');
      }
      throw err;
    }

    const row = await this.db.queryOne('SELECT * FROM appointments WHERE id = ?', [id]);
    return mapAppointment(row!);
  }

  async listAppointments(ctx: RequestContext, tenantId: string): Promise<Appointment[]> {
    requireTenantMatch(ctx, tenantId);
    requirePermission(ctx, 'appointments.view');
    const rows = await this.db.query(
      'SELECT * FROM appointments WHERE tenant_id = ? ORDER BY appointment_date DESC, slot_time ASC LIMIT 200',
      [tenantId]
    );
    return rows.map(mapAppointment);
  }

  async updateAppointmentStatus(ctx: RequestContext, tenantId: string, appointmentId: string, patch: Record<string, unknown>): Promise<Appointment> {
    requireTenantMatch(ctx, tenantId);
    requirePermission(ctx, 'appointments.manage');
    const row = await this.db.queryOne('SELECT * FROM appointments WHERE id = ? AND tenant_id = ?', [appointmentId, tenantId]);
    if (!row) throw new NotFoundError('Appointment not found');
    const existing = mapAppointment(row);
    const now = utcNow();
    const nextStatus = (patch.status as Appointment['status']) ?? existing.status;
    const nextDate = (patch.appointmentDate as string) ?? existing.appointmentDate;
    const nextSlot = (patch.slotTime as string) ?? existing.slotTime;
    const nextNotes = (patch.notes as string) ?? existing.notes;
    await this.db.execute(
      'UPDATE appointments SET status = ?, appointment_date = ?, slot_time = ?, notes = ?, updated_at = ? WHERE id = ? AND tenant_id = ?',
      [nextStatus, nextDate, nextSlot, nextNotes, now, appointmentId, tenantId]
    );
    const updated = { ...existing, status: nextStatus, appointmentDate: nextDate, slotTime: nextSlot, notes: nextNotes, updatedAt: now };
    await this.audit.record(this.db, {
      ctx: { ...ctx, tenantId },
      actionType: 'update',
      entityType: 'appointment',
      entityId: appointmentId,
      entityDisplayName: existing.bookingRef,
      previousValues: { status: existing.status, appointmentDate: existing.appointmentDate, slotTime: existing.slotTime },
      newValues: { status: nextStatus, appointmentDate: nextDate, slotTime: nextSlot },
      changeReason: nextNotes || `Updated appointment status to ${nextStatus}`,
    });
    return updated;
  }

  // ---------- SERVICES ----------
  async listServices(tenantId: string): Promise<MedicalService[]> {
    const rows = await this.db.query(
      'SELECT * FROM services WHERE tenant_id = ? ORDER BY is_featured DESC, is_package ASC, title ASC',
      [tenantId]
    );
    return rows.map(mapService);
  }

  async createService(ctx: RequestContext, tenantId: string, input: Record<string, unknown>): Promise<MedicalService> {
    requireTenantMatch(ctx, tenantId);
    requirePermission(ctx, 'services.edit');
    const id = generateId();
    const now = utcNow();
    const slug = `${slugify(String(input.title))}-${id.slice(0, 6)}`;
    await this.db.execute(
      `INSERT INTO services (
        id, tenant_id, department_id, title, slug, category, description,
        procedure_details, preparation_instructions, duration_minutes,
        base_price, discounted_price, price_range_text, price_on_request,
        show_price_publicly, image_url, is_package, is_featured, is_active,
        approval_status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'published', ?, ?)`,
      [
        id, tenantId, input.departmentId ? String(input.departmentId) : null,
        String(input.title), slug, String(input.category), String(input.description ?? ''),
        String(input.procedureDetails ?? ''), String(input.preparationInstructions ?? ''),
        Number(input.durationMinutes ?? 30),
        input.basePrice !== undefined && input.basePrice !== null ? Number(input.basePrice) : null,
        input.discountedPrice !== undefined && input.discountedPrice !== null ? Number(input.discountedPrice) : null,
        input.priceRangeText ? String(input.priceRangeText) : null,
        input.priceOnRequest ? 1 : 0, input.showPricePublicly !== false ? 1 : 0,
        input.imageUrl ? String(input.imageUrl) : null, input.isPackage ? 1 : 0,
        input.isFeatured ? 1 : 0, input.isActive !== false ? 1 : 0, now, now,
      ]
    );
    const created = mapService((await this.db.queryOne('SELECT * FROM services WHERE id = ?', [id]))!);
    await this.audit.record(this.db, {
      ctx: { ...ctx, tenantId },
      actionType: 'create',
      entityType: 'service',
      entityId: id,
      entityDisplayName: created.title,
      newValues: created as unknown as Record<string, unknown>,
      changeReason: String(input.changeReason ?? 'Created medical service'),
    });
    return created;
  }

  async updateService(ctx: RequestContext, tenantId: string, serviceId: string, patch: Record<string, unknown>): Promise<MedicalService> {
    requireTenantMatch(ctx, tenantId);
    requirePermission(ctx, 'services.edit');
    const row = await this.db.queryOne('SELECT * FROM services WHERE id = ? AND tenant_id = ?', [serviceId, tenantId]);
    if (!row) throw new NotFoundError('Service not found');
    const existing = mapService(row);
    const next = await this.applyServiceUpdate(tenantId, existing, patch);
    await this.audit.record(this.db, {
      ctx: { ...ctx, tenantId },
      actionType: 'update',
      entityType: 'service',
      entityId: serviceId,
      entityDisplayName: next.title,
      previousValues: existing as unknown as Record<string, unknown>,
      newValues: next as unknown as Record<string, unknown>,
      changeReason: String(patch.changeReason ?? 'Updated medical service'),
    });
    return next;
  }

  private async applyServiceUpdate(tenantId: string, existing: MedicalService, patch: Record<string, unknown>): Promise<MedicalService> {
    const now = utcNow();
    const next: MedicalService = {
      ...existing,
      departmentId: patch.departmentId !== undefined ? (patch.departmentId as string | null) : existing.departmentId,
      title: (patch.title as string) ?? existing.title,
      category: (patch.category as string) ?? existing.category,
      description: (patch.description as string) ?? existing.description,
      procedureDetails: (patch.procedureDetails as string) ?? existing.procedureDetails,
      preparationInstructions: (patch.preparationInstructions as string) ?? existing.preparationInstructions,
      durationMinutes: patch.durationMinutes !== undefined ? Number(patch.durationMinutes) : existing.durationMinutes,
      basePrice: patch.basePrice !== undefined ? (patch.basePrice === null ? null : Number(patch.basePrice)) : existing.basePrice,
      discountedPrice: patch.discountedPrice !== undefined ? (patch.discountedPrice === null ? null : Number(patch.discountedPrice)) : existing.discountedPrice,
      priceRangeText: patch.priceRangeText !== undefined ? (patch.priceRangeText as string | null) : existing.priceRangeText,
      priceOnRequest: patch.priceOnRequest !== undefined ? Boolean(patch.priceOnRequest) : existing.priceOnRequest,
      showPricePublicly: patch.showPricePublicly !== undefined ? Boolean(patch.showPricePublicly) : existing.showPricePublicly,
      imageUrl: patch.imageUrl !== undefined ? (patch.imageUrl as string | null) : existing.imageUrl,
      isPackage: patch.isPackage !== undefined ? Boolean(patch.isPackage) : existing.isPackage,
      isFeatured: patch.isFeatured !== undefined ? Boolean(patch.isFeatured) : existing.isFeatured,
      isActive: patch.isActive !== undefined ? Boolean(patch.isActive) : existing.isActive,
      updatedAt: now,
    };
    await this.db.execute(
      `UPDATE services SET
        department_id=?, title=?, category=?, description=?, procedure_details=?,
        preparation_instructions=?, duration_minutes=?, base_price=?, discounted_price=?,
        price_range_text=?, price_on_request=?, show_price_publicly=?, image_url=?,
        is_package=?, is_featured=?, is_active=?, updated_at=?
       WHERE id=? AND tenant_id=?`,
      [
        next.departmentId, next.title, next.category, next.description, next.procedureDetails,
        next.preparationInstructions, next.durationMinutes, next.basePrice, next.discountedPrice,
        next.priceRangeText, next.priceOnRequest ? 1 : 0, next.showPricePublicly ? 1 : 0, next.imageUrl,
        next.isPackage ? 1 : 0, next.isFeatured ? 1 : 0, next.isActive ? 1 : 0, now, existing.id, tenantId,
      ]
    );
    return next;
  }

  // ---------- CERTIFICATES ----------
  async listCertificates(tenantId: string): Promise<Certificate[]> {
    const rows = await this.db.query('SELECT * FROM certificates WHERE tenant_id = ? ORDER BY issue_date DESC', [tenantId]);
    return rows.map(mapCertificate);
  }

  async createCertificate(ctx: RequestContext, tenantId: string, input: Record<string, unknown>): Promise<Certificate> {
    requireTenantMatch(ctx, tenantId);
    requirePermission(ctx, 'certificates.edit');
    const id = generateId();
    const now = utcNow();
    const expiry = input.expiryDate ? String(input.expiryDate) : null;
    const status = computeCertificateStatus(expiry);
    await this.db.execute(
      `INSERT INTO certificates (
        id, tenant_id, name, category, issuing_authority, certificate_number,
        issue_date, expiry_date, document_url, image_url, verification_url,
        description, status, approval_status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'published', ?, ?)`,
      [
        id, tenantId, String(input.name), String(input.category), String(input.issuingAuthority),
        String(input.certificateNumber), String(input.issueDate), expiry,
        input.documentUrl ? String(input.documentUrl) : null,
        input.imageUrl ? String(input.imageUrl) : null,
        input.verificationUrl ? String(input.verificationUrl) : null,
        String(input.description ?? ''), status, now, now,
      ]
    );
    const created = mapCertificate((await this.db.queryOne('SELECT * FROM certificates WHERE id = ?', [id]))!);
    await this.audit.record(this.db, {
      ctx: { ...ctx, tenantId },
      actionType: 'create',
      entityType: 'certificate',
      entityId: id,
      entityDisplayName: created.name,
      newValues: created as unknown as Record<string, unknown>,
      changeReason: String(input.changeReason ?? 'Added certificate'),
    });
    return created;
  }

  async updateCertificate(ctx: RequestContext, tenantId: string, certId: string, patch: Record<string, unknown>): Promise<Certificate> {
    requireTenantMatch(ctx, tenantId);
    requirePermission(ctx, 'certificates.edit');
    const row = await this.db.queryOne('SELECT * FROM certificates WHERE id = ? AND tenant_id = ?', [certId, tenantId]);
    if (!row) throw new NotFoundError('Certificate not found');
    const existing = mapCertificate(row);
    const expiry = patch.expiryDate !== undefined ? (patch.expiryDate ? String(patch.expiryDate) : null) : existing.expiryDate;
    const next: Certificate = {
      ...existing,
      name: (patch.name as string) ?? existing.name,
      issuingAuthority: (patch.issuingAuthority as string) ?? existing.issuingAuthority,
      certificateNumber: (patch.certificateNumber as string) ?? existing.certificateNumber,
      issueDate: (patch.issueDate as string) ?? existing.issueDate,
      expiryDate: expiry,
      verificationUrl: patch.verificationUrl !== undefined ? (patch.verificationUrl as string | null) : existing.verificationUrl,
      description: (patch.description as string) ?? existing.description,
      status: computeCertificateStatus(expiry),
      updatedAt: utcNow(),
    };
    await this.db.execute(
      `UPDATE certificates SET name=?, issuing_authority=?, certificate_number=?, issue_date=?, expiry_date=?, verification_url=?, description=?, status=?, updated_at=? WHERE id=? AND tenant_id=?`,
      [next.name, next.issuingAuthority, next.certificateNumber, next.issueDate, next.expiryDate, next.verificationUrl, next.description, next.status, next.updatedAt, certId, tenantId]
    );
    await this.audit.record(this.db, {
      ctx: { ...ctx, tenantId },
      actionType: 'update',
      entityType: 'certificate',
      entityId: certId,
      entityDisplayName: next.name,
      previousValues: existing as unknown as Record<string, unknown>,
      newValues: next as unknown as Record<string, unknown>,
      changeReason: String(patch.changeReason ?? 'Updated certificate'),
    });
    return next;
  }

  async deleteService(ctx: RequestContext, tenantId: string, serviceId: string, reason = 'Deactivated service'): Promise<void> {
    requireTenantMatch(ctx, tenantId);
    requirePermission(ctx, 'services.edit');
    const row = await this.db.queryOne('SELECT * FROM services WHERE id = ? AND tenant_id = ?', [serviceId, tenantId]);
    if (!row) throw new NotFoundError('Service not found');
    const existing = mapService(row);
    await this.db.execute('UPDATE services SET is_active = 0, updated_at = ? WHERE id = ? AND tenant_id = ?', [utcNow(), serviceId, tenantId]);
    await this.audit.record(this.db, {
      ctx: { ...ctx, tenantId },
      actionType: 'delete',
      entityType: 'service',
      entityId: serviceId,
      entityDisplayName: existing.title,
      previousValues: existing as unknown as Record<string, unknown>,
      newValues: { ...existing, isActive: false },
      changeReason: reason,
    });
  }

  async getNotifications(ctx: RequestContext, tenantId: string) {
    requireTenantMatch(ctx, tenantId);
    const [certs, approvals, appointments] = await Promise.all([
      this.listCertificates(tenantId),
      this.listApprovals(ctx, tenantId),
      this.db.query(
        "SELECT id, booking_ref, patient_name, appointment_date, slot_time, status FROM appointments WHERE tenant_id = ? AND status IN ('pending','confirmed') ORDER BY appointment_date ASC LIMIT 10",
        [tenantId]
      ),
    ]);

    const items: Array<{ id: string; type: 'warning' | 'approval' | 'appointment'; title: string; detail: string; createdAt: string }> = [];
    for (const c of certs) {
      if (c.status === 'expired') {
        items.push({ id: `cert-${c.id}`, type: 'warning', title: `Expired Certificate: ${c.name}`, detail: `Expired on ${c.expiryDate}`, createdAt: c.updatedAt });
      } else if (c.status === 'expiring_soon') {
        items.push({ id: `cert-${c.id}`, type: 'warning', title: `Certificate Expiring Soon: ${c.name}`, detail: `Renewal due by ${c.expiryDate}`, createdAt: c.updatedAt });
      }
    }
    for (const a of approvals.filter((x) => x.status === 'submitted')) {
      items.push({ id: `app-${a.id}`, type: 'approval', title: `Pending Approval: ${a.entityDisplayName}`, detail: `Submitted by ${a.submittedByName}`, createdAt: a.submittedAt });
    }
    for (const ap of appointments) {
      items.push({
        id: `apt-${String(ap.id)}`,
        type: 'appointment',
        title: `Upcoming Booking: ${String(ap.booking_ref)}`,
        detail: `${String(ap.appointment_date)} at ${String(ap.slot_time)} (${String(ap.status)})`,
        createdAt: utcNow(),
      });
    }
    return { notifications: items, unreadCount: items.length };
  }

  // ---------- CONTENT, TESTIMONIALS, FAQS, BLOG ----------
  async listContentPages(tenantId: string): Promise<ContentPage[]> {
    const rows = await this.db.query('SELECT * FROM content_pages WHERE tenant_id = ? ORDER BY display_order ASC', [tenantId]);
    return rows.map(mapContentPage);
  }

  async upsertContentPage(ctx: RequestContext, tenantId: string, input: Record<string, unknown>): Promise<ContentPage> {
    requireTenantMatch(ctx, tenantId);
    requirePermission(ctx, 'content.edit');
    const slug = String(input.slug).toLowerCase();
    const existingRow = await this.db.queryOne('SELECT * FROM content_pages WHERE tenant_id = ? AND slug = ?', [tenantId, slug]);
    const now = utcNow();

    if (existingRow) {
      const existing = mapContentPage(existingRow);
      await this.db.execute(
        `UPDATE content_pages SET title=?, subtitle=?, page_type=?, body=?, sections_json=?, seo_title=?, seo_description=?, is_published=?, display_order=?, updated_at=?
         WHERE id=? AND tenant_id=?`,
        [
          String(input.title), String(input.subtitle ?? ''), String(input.pageType ?? existing.pageType),
          String(input.body ?? ''), JSON.stringify(input.sections ?? existing.sections),
          String(input.seoTitle ?? ''), String(input.seoDescription ?? ''),
          input.isPublished !== false ? 1 : 0, Number(input.displayOrder ?? existing.displayOrder),
          now, existing.id, tenantId,
        ]
      );
      const updated = mapContentPage((await this.db.queryOne('SELECT * FROM content_pages WHERE id = ?', [existing.id]))!);
      await this.audit.record(this.db, {
        ctx: { ...ctx, tenantId },
        actionType: 'update',
        entityType: 'content_page',
        entityId: existing.id,
        entityDisplayName: updated.title,
        previousValues: existing as unknown as Record<string, unknown>,
        newValues: updated as unknown as Record<string, unknown>,
        changeReason: String(input.changeReason ?? 'Updated website page'),
      });
      return updated;
    }

    const id = generateId();
    await this.db.execute(
      `INSERT INTO content_pages (id, tenant_id, slug, title, subtitle, page_type, body, sections_json, seo_title, seo_description, is_published, display_order, approval_status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'published', ?, ?)`,
      [
        id, tenantId, slug, String(input.title), String(input.subtitle ?? ''), String(input.pageType ?? 'standard'),
        String(input.body ?? ''), JSON.stringify(input.sections ?? []),
        String(input.seoTitle ?? ''), String(input.seoDescription ?? ''),
        input.isPublished !== false ? 1 : 0, Number(input.displayOrder ?? 0), now, now,
      ]
    );
    const created = mapContentPage((await this.db.queryOne('SELECT * FROM content_pages WHERE id = ?', [id]))!);
    await this.audit.record(this.db, {
      ctx: { ...ctx, tenantId },
      actionType: 'create',
      entityType: 'content_page',
      entityId: id,
      entityDisplayName: created.title,
      newValues: created as unknown as Record<string, unknown>,
      changeReason: String(input.changeReason ?? 'Created website page'),
    });
    return created;
  }

  async listTestimonials(tenantId: string): Promise<Testimonial[]> {
    const rows = await this.db.query('SELECT * FROM testimonials WHERE tenant_id = ? ORDER BY created_at DESC', [tenantId]);
    return rows.map(mapTestimonial);
  }

  async listFaqs(tenantId: string): Promise<FaqItem[]> {
    const rows = await this.db.query('SELECT * FROM faqs WHERE tenant_id = ? ORDER BY display_order ASC', [tenantId]);
    return rows.map(mapFaq);
  }

  async listBlogArticles(tenantId: string): Promise<BlogArticle[]> {
    const rows = await this.db.query('SELECT * FROM blog_articles WHERE tenant_id = ? ORDER BY published_at DESC, created_at DESC', [tenantId]);
    return rows.map(mapBlog);
  }

  // ---------- THEME ----------
  async getActiveTheme(tenantId: string): Promise<ThemeConfig | null> {
    const row = await this.db.queryOne(
      'SELECT * FROM theme_configs WHERE tenant_id = ? AND is_draft = 0 ORDER BY version_number DESC LIMIT 1',
      [tenantId]
    );
    return row ? mapTheme(row) : null;
  }

  async saveTheme(ctx: RequestContext, tenantId: string, input: Record<string, unknown>): Promise<ThemeConfig> {
    requireTenantMatch(ctx, tenantId);
    requirePermission(ctx, 'theme.edit');
    const prev = await this.getActiveTheme(tenantId);
    const nextVersion = (prev?.versionNumber ?? 0) + 1;
    const isDraft = input.publish === false;
    const id = generateId();
    const now = utcNow();

    await this.db.execute(
      `INSERT INTO theme_configs (
        id, tenant_id, preset_name, primary_color, secondary_color, accent_color,
        background_color, surface_color, text_color, font_heading, font_body,
        border_radius, color_mode, animation_intensity, hero_layout, header_style,
        section_order_json, custom_css, motion_settings_json, is_draft, version_number, published_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id, tenantId, String(input.presetName ?? 'Custom'),
        String(input.primaryColor), String(input.secondaryColor), String(input.accentColor),
        String(input.backgroundColor), String(input.surfaceColor), String(input.textColor),
        String(input.fontHeading ?? 'Plus Jakarta Sans'), String(input.fontBody ?? 'Inter'),
        String(input.borderRadius ?? '14px'), String(input.colorMode ?? 'light'),
        String(input.animationIntensity ?? 'balanced'), String(input.heroLayout ?? 'split'),
        String(input.headerStyle ?? 'clean'),
        JSON.stringify(input.sectionOrder ?? prev?.sectionOrder ?? ['hero', 'stats', 'departments', 'doctors', 'services', 'certificates', 'testimonials', 'faqs', 'cta']),
        String(input.customCss ?? ''),
        JSON.stringify(input.motionSettings ?? prev?.motionSettings ?? { preset: 'balanced', heroAnimation: true, scrollReveal: true, pointerParallax: true, pageTransitions: true, buttonMicroInteractions: true, durationScale: 1 }),
        isDraft ? 1 : 0, nextVersion, isDraft ? null : now, now,
      ]
    );

    const saved = mapTheme((await this.db.queryOne('SELECT * FROM theme_configs WHERE id = ?', [id]))!);
    await this.audit.record(this.db, {
      ctx: { ...ctx, tenantId },
      actionType: isDraft ? 'update' : 'publish',
      entityType: 'theme',
      entityId: tenantId,
      entityDisplayName: `Theme: ${saved.presetName} (v${nextVersion})`,
      previousValues: prev as unknown as Record<string, unknown> | null,
      newValues: saved as unknown as Record<string, unknown>,
      approvalStatus: isDraft ? 'draft' : 'published',
      changeReason: String(input.changeReason ?? (isDraft ? 'Saved theme draft' : 'Published white-label theme')),
    });
    return saved;
  }

  // ---------- MEDIA ----------
  async uploadMedia(
    ctx: RequestContext,
    tenantId: string,
    data: Uint8Array,
    meta: { originalName: string; mimeType: string; visibility: 'public' | 'private'; category?: string; altText?: string }
  ): Promise<MediaAsset> {
    requireTenantMatch(ctx, tenantId);
    requirePermission(ctx, 'media.upload');
    const stored = await this.storage.upload(data, {
      tenantId,
      originalName: meta.originalName,
      mimeType: meta.mimeType,
      visibility: meta.visibility,
      category: meta.category,
    });
    const id = generateId();
    const now = utcNow();
    await this.db.execute(
      `INSERT INTO media_assets (id, tenant_id, storage_provider, object_key, original_name, mime_type, size_bytes, checksum_sha256, visibility, category, alt_text, url, uploaded_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id, tenantId, stored.provider, stored.key, meta.originalName, stored.mimeType,
        stored.sizeBytes, stored.checksumSha256, meta.visibility, meta.category ?? 'general',
        meta.altText ?? meta.originalName, stored.url, ctx.userId, now,
      ]
    );
    const asset = mapMedia((await this.db.queryOne('SELECT * FROM media_assets WHERE id = ?', [id]))!);
    await this.audit.record(this.db, {
      ctx: { ...ctx, tenantId },
      actionType: 'create',
      entityType: 'media',
      entityId: id,
      entityDisplayName: asset.originalName,
      newValues: { originalName: asset.originalName, mimeType: asset.mimeType, sizeBytes: asset.sizeBytes, visibility: asset.visibility, url: asset.url },
      changeReason: 'Uploaded media asset',
    });
    return asset;
  }

  async listMedia(tenantId: string, visibility?: 'public' | 'private'): Promise<MediaAsset[]> {
    const rows = visibility
      ? await this.db.query('SELECT * FROM media_assets WHERE tenant_id = ? AND visibility = ? ORDER BY created_at DESC', [tenantId, visibility])
      : await this.db.query('SELECT * FROM media_assets WHERE tenant_id = ? ORDER BY created_at DESC', [tenantId]);
    return rows.map(mapMedia);
  }

  // ---------- AUDIT & NON-DESTRUCTIVE VERSION RESTORATION ----------
  async listAuditEvents(ctx: RequestContext, tenantId: string, filters: Record<string, string | number | undefined>) {
    requireTenantMatch(ctx, tenantId);
    requirePermission(ctx, 'audit.view');
    return this.audit.list(this.db, tenantId, {
      entityType: filters.entityType ? String(filters.entityType) : undefined,
      entityId: filters.entityId ? String(filters.entityId) : undefined,
      actorUserId: filters.actorUserId ? String(filters.actorUserId) : undefined,
      actorRole: filters.actorRole ? String(filters.actorRole) : undefined,
      actionType: filters.actionType ? String(filters.actionType) : undefined,
      approvalStatus: filters.approvalStatus ? String(filters.approvalStatus) : undefined,
      dateFrom: filters.dateFrom ? String(filters.dateFrom) : undefined,
      dateTo: filters.dateTo ? String(filters.dateTo) : undefined,
      limit: filters.limit ? Number(filters.limit) : 50,
      offset: filters.offset ? Number(filters.offset) : 0,
    });
  }

  async getAuditDiff(ctx: RequestContext, tenantId: string, eventId: string) {
    requireTenantMatch(ctx, tenantId);
    requirePermission(ctx, 'audit.view');
    const event = await this.audit.getById(this.db, tenantId, eventId);
    if (!event) throw new NotFoundError('Audit event not found');
    return {
      event,
      diff: computeDiff(event.previousValues, event.newValues),
    };
  }

  async restoreFromAuditEvent(
    ctx: RequestContext,
    tenantId: string,
    eventId: string,
    options: { reason?: string; fields?: string[] } = {}
  ) {
    requireTenantMatch(ctx, tenantId);
    requirePermission(ctx, 'audit.restore');

    const event = await this.audit.getById(this.db, tenantId, eventId);
    if (!event) throw new NotFoundError('Audit event not found');

    const targetSnapshot = event.previousValues ?? event.newValues;
    if (!targetSnapshot) {
      throw new ValidationError('This audit event has no restorable snapshot');
    }

    const patch: Record<string, unknown> = options.fields?.length
      ? Object.fromEntries(options.fields.filter((f) => f in targetSnapshot).map((f) => [f, targetSnapshot[f]]))
      : { ...targetSnapshot };

    const currentBeforeRestore = await this.applyEntitySnapshot(tenantId, event.entityType, event.entityId, patch);

    // Record restoration as a brand new append-only audit event (never mutates old audit history!)
    const restoredEvent = await this.audit.record(this.db, {
      ctx: { ...ctx, tenantId },
      actionType: 'restore',
      entityType: event.entityType,
      entityId: event.entityId,
      entityDisplayName: event.entityDisplayName,
      previousValues: currentBeforeRestore.before,
      newValues: currentBeforeRestore.after,
      changeReason: options.reason ?? `Restored from audit event ${event.eventId} (v${event.versionNumber})`,
    });

    return { restoredEvent, restoredEntity: currentBeforeRestore.after };
  }

  private async applyEntitySnapshot(
    tenantId: string,
    entityType: string,
    entityId: string,
    patch: Record<string, unknown>
  ): Promise<{ before: Record<string, unknown> | null; after: Record<string, unknown> }> {
    if (entityType === 'doctor') {
      const existing = await this.getDoctor(tenantId, entityId);
      if (!existing) throw new NotFoundError('Doctor record not found');
      const updated = await this.applyDoctorUpdate(tenantId, existing, patch);
      return { before: existing as unknown as Record<string, unknown>, after: updated as unknown as Record<string, unknown> };
    }
    if (entityType === 'service') {
      const row = await this.db.queryOne('SELECT * FROM services WHERE id = ? AND tenant_id = ?', [entityId, tenantId]);
      if (!row) throw new NotFoundError('Service record not found');
      const existing = mapService(row);
      const updated = await this.applyServiceUpdate(tenantId, existing, patch);
      return { before: existing as unknown as Record<string, unknown>, after: updated as unknown as Record<string, unknown> };
    }
    if (entityType === 'hospital_profile') {
      const existing = await this.getTenantById(tenantId);
      if (!existing) throw new NotFoundError('Tenant record not found');
      const now = utcNow();
      const merged = { ...existing, ...patch, updatedAt: now };
      await this.db.execute(
        'UPDATE tenants SET name=?, tagline=?, description=?, phone=?, emergency_phone=?, email=?, address=?, show_prices_publicly=?, updated_at=? WHERE id=?',
        [merged.name, merged.tagline, merged.description, merged.phone, merged.emergencyPhone, merged.email, merged.address, merged.showPricesPublicly ? 1 : 0, now, tenantId]
      );
      return { before: existing as unknown as Record<string, unknown>, after: merged as unknown as Record<string, unknown> };
    }
    if (entityType === 'theme') {
      const existing = await this.getActiveTheme(tenantId);
      const now = utcNow();
      const id = generateId();
      const v = (existing?.versionNumber ?? 0) + 1;
      await this.db.execute(
        `INSERT INTO theme_configs (
          id, tenant_id, preset_name, primary_color, secondary_color, accent_color,
          background_color, surface_color, text_color, font_heading, font_body,
          border_radius, color_mode, animation_intensity, hero_layout, header_style,
          section_order_json, custom_css, is_draft, version_number, published_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)`,
        [
          id, tenantId, String(patch.presetName ?? existing?.presetName ?? 'Restored'),
          String(patch.primaryColor ?? existing?.primaryColor ?? '#0F766E'),
          String(patch.secondaryColor ?? existing?.secondaryColor ?? '#0E7490'),
          String(patch.accentColor ?? existing?.accentColor ?? '#0EA5E9'),
          String(patch.backgroundColor ?? existing?.backgroundColor ?? '#F8FAFC'),
          String(patch.surfaceColor ?? existing?.surfaceColor ?? '#FFFFFF'),
          String(patch.textColor ?? existing?.textColor ?? '#0F172A'),
          String(patch.fontHeading ?? existing?.fontHeading ?? 'Plus Jakarta Sans'),
          String(patch.fontBody ?? existing?.fontBody ?? 'Inter'),
          String(patch.borderRadius ?? existing?.borderRadius ?? '14px'),
          String(patch.colorMode ?? existing?.colorMode ?? 'light'),
          String(patch.animationIntensity ?? existing?.animationIntensity ?? 'balanced'),
          String(patch.heroLayout ?? existing?.heroLayout ?? 'split'),
          String(patch.headerStyle ?? existing?.headerStyle ?? 'clean'),
          JSON.stringify(patch.sectionOrder ?? existing?.sectionOrder ?? ['hero', 'stats', 'departments', 'doctors', 'services', 'certificates', 'testimonials', 'faqs', 'cta']),
          String(patch.customCss ?? existing?.customCss ?? ''),
          v, now, now,
        ]
      );
      const after = mapTheme((await this.db.queryOne('SELECT * FROM theme_configs WHERE id = ?', [id]))!);
      return { before: existing as unknown as Record<string, unknown> | null, after: after as unknown as Record<string, unknown> };
    }
    throw new ValidationError(`Version restoration is not supported for entity type: ${entityType}`);
  }

  // ---------- PUBLIC WEBSITE BUNDLE ----------
  async getPublicSiteBundle(tenantSlugOrDomain: string) {
    const tenant = await this.getTenantBySlugOrDomain(tenantSlugOrDomain);
    if (!tenant) throw new NotFoundError('Hospital not found');
    const [theme, departments, doctors, services, certificates, testimonials, faqs, blogs, media, pages] =
      await Promise.all([
        this.getActiveTheme(tenant.id),
        this.listDepartments(tenant.id),
        this.listDoctors(tenant.id),
        this.listServices(tenant.id),
        this.listCertificates(tenant.id),
        this.listTestimonials(tenant.id),
        this.listFaqs(tenant.id),
        this.listBlogArticles(tenant.id),
        this.listMedia(tenant.id, 'public'),
        this.listContentPages(tenant.id),
      ]);

    const visibleServices = services.filter((s) => s.isActive).map((s) => ({
      ...s,
      basePrice: tenant.showPricesPublicly && s.showPricePublicly && !s.priceOnRequest ? s.basePrice : null,
      discountedPrice: tenant.showPricesPublicly && s.showPricePublicly && !s.priceOnRequest ? s.discountedPrice : null,
    }));

    return {
      tenant,
      theme,
      departments: departments.filter((d) => d.isActive),
      doctors: doctors.filter((d) => d.isActive),
      services: visibleServices,
      certificates,
      testimonials: testimonials.filter((t) => t.isPublished),
      faqs: faqs.filter((f) => f.isPublished),
      blogs: blogs.filter((b) => b.isPublished),
      gallery: media,
      pages: pages.filter((p) => p.isPublished),
    };
  }
}

function mapDepartmentOrDoctor(row: Record<string, unknown> | null): Doctor {
  if (!row) throw new NotFoundError('Doctor not found');
  return mapDoctor(row);
}
