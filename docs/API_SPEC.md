# HospitalOS REST API Specification

Base URL: `/api/v1`

## Public (Tenant-Resolved)
- `GET /health` — DB & storage health check
- `GET /public/hospitals` — Active hospital directory
- `GET /public/:tenantSlug/site` — Full white-label website bundle (theme, departments, doctors, services, certificates, testimonials, FAQs, blogs, gallery, pages)
- `GET /public/:tenantSlug/doctors/:doctorId/slots?date=YYYY-MM-DD` — Real-time available slots
- `POST /public/:tenantSlug/appointments` — Concurrency-safe patient booking
- `GET /public/:tenantSlug/seo/sitemap.xml` — Dynamic tenant XML sitemap
- `GET /media/file?key=...` — Media streaming via StorageProvider

## Authentication
- `POST /auth/login` — Authenticate and receive signed JWT
- `GET /auth/me` — Current authenticated user & tenant profile

## Platform Super Admin
- `GET /platform/overview` — Platform metrics, tenants & plans
- `GET /platform/plans` / `POST /platform/plans` — Subscription plans
- `POST /platform/tenants` — Register new hospital tenant (+ optional admin )
- `GET /platform/tenants/:tenantId/export` — Full tenant portable export with SHA-256 checksum
- `POST /platform/migration/verify` — Live migration & checksum verification test

## Tenant-Scoped Operations (Strict Tenant Isolation)
- `GET /tenants/:tenantId` / `PATCH /tenants/:tenantId` — Hospital profile & approval mode
- `GET /tenants/:tenantId/users` — Tenant users
- `GET /tenants/:tenantId/supervisors` — Slot 1, Slot 2, and replaced history
- `POST /tenants/:tenantId/supervisors` — Assign/replace slot 1 or 2 (`409` on slot 3)
- `PATCH /tenants/:tenantId/users/:userId/permissions` — Granular permission updates
- `GET / POST /tenants/:tenantId/departments`
- `GET / POST /tenants/:tenantId/doctors` · `PATCH / DELETE /tenants/:tenantId/doctors/:doctorId`
- `GET / POST /tenants/:tenantId/services` · `PATCH / DELETE /tenants/:tenantId/services/:serviceId`
- `GET / POST /tenants/:tenantId/certificates` · `PATCH /tenants/:tenantId/certificates/:certId`
- `GET /tenants/:tenantId/appointments` · `PATCH /tenants/:tenantId/appointments/:appointmentId`
- `GET / PUT /tenants/:tenantId/pages`
- `GET / PUT /tenants/:tenantId/theme`
- `GET / POST /tenants/:tenantId/media`
- `GET /tenants/:tenantId/approvals` · `POST /tenants/:tenantId/approvals/:approvalId/review`
- `GET /tenants/:tenantId/notifications`
- `GET /tenants/:tenantId/export`
- `GET /tenants/:tenantId/audit` · `GET /tenants/:tenantId/audit/:eventId/diff` · `POST /tenants/:tenantId/audit/:eventId/restore`
