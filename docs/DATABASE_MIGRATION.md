# Database Portability & Migration Guide

All business services depend strictly on `DatabaseProvider` (`packages/database/src/interfaces.ts`) and never import provider-specific clients.

## Supported Adapters
- **SQLiteDatabaseProvider** — Built-in `node:sqlite` (local development & single-node hosting)
- **D1DatabaseProvider** — Cloudflare D1 serverless database
- **PostgreSQLDatabaseProvider** — PostgreSQL pool adapter with `?` → `$1, $2` placeholder translation
- **MySQLDatabaseProvider** — MySQL2-compatible pool adapter

## Running a Portable Migration Verification
1. Authenticate as Platform Super Admin in `/admin`.
2. Open **Platform SaaS Admin → Run Live Migration Test**.
3. This runs `migrateDatabasePortable()` to export all 17 tables in foreign-key order, verify SHA-256 checksums, bulk import into a fresh isolated database, and confirm record counts match.
4. For production migrations, export via `GET /api/v1/platform/tenants/:tenantId/export` and retain the source database until the target passes reconciliation and explicit cutover approval.
