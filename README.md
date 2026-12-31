# HospitalOS — Multi-Tenant White-Label Hospital Website SaaS Platform

HospitalOS is a modular, database-portable, serverless-first multi-tenant hospital website and healthcare operations SaaS platform. One shared codebase serves multiple independent hospitals with isolated branding, domains, doctors, services, certificates, appointments, strictly two supervisors per hospital, and a hash-chained append-only audit & version history engine.

## Quick Start (Local, Zero Paid Dependencies)

```bash
npm install
npm run build:packages
npm run dev:all
```

- **Public Hospital Website:** http://localhost:5173 (switch between **Aurelia Multispeciality Hospital** and **Veridian Heart & Neuro Institute** via the top SaaS bar)
- **Admin & Supervisor Console:** http://localhost:5173/admin
- **REST API:** http://localhost:3001/api/v1/health

## Seeded Demo Accounts

| Role | Email | Password |
|---|---|---|
| Platform Super Admin | `superadmin@hospitalos.com` | `SuperAdmin@2026!` |
| Aurelia Hospital Admin | `admin@aurelia.hospital` | `Admin@2026!` |
| Aurelia Supervisor 1 | `sup1@aurelia.hospital` | `Supervisor@2026!` |
| Aurelia Supervisor 2 | `sup2@aurelia.hospital` | `Supervisor@2026!` |
| Veridian Hospital Admin | `admin@veridian.hospital` | `Admin@2026!` |

## Architecture

- `packages/domain` — Pure types, RBAC permissions, enums, error classes
- `packages/validation` — Centralised Zod schemas
- `packages/database` — `DatabaseProvider` interface + **SQLite** (`node:sqlite`), **Cloudflare D1**, **PostgreSQL**, **MySQL** adapters + portable export/migration utility
- `packages/storage` — `StorageProvider` interface + **Local filesystem** & **Cloudflare R2** adapters
- `packages/auth` — Web-Crypto PBKDF2 password hashing, HMAC-SHA256 JWT, RBAC & tenant guards
- `packages/audit` — Append-only hash-chained audit engine, redaction, diff calculation
- `packages/application` — Tenant-aware business services & idempotent seed
- `apps/api` — Hono REST API (identical app runs on Node.js locally AND Cloudflare Workers)
- `apps/web` — React + TypeScript + Vite + Tailwind CSS v4 + Framer Motion + TanStack Query

## Testing

```bash
npm test
npm run typecheck
npm run build
```

## Documentation

- [Security Architecture](docs/SECURITY.md)
- [Database Migration & Portability](docs/DATABASE_MIGRATION.md)
- [Deployment Guide (Cloudflare, Local & Docker)](docs/DEPLOYMENT.md)
