# Security Architecture

- **Password Hashing:** Web-Crypto PBKDF2-SHA256 (100,000 iterations, unique random 16-byte salt, constant-time verification). Runs natively on both Node.js and Cloudflare Workers without native C++ addons.
- **Session Tokens:** HMAC-SHA256 signed JWTs with expiration claims; always verified server-side.
- **Tenant Isolation:** Every tenant-owned record carries `tenant_id`. Every protected endpoint verifies `requireTenantMatch(ctx, tenantId)` before querying or mutating records.
- **Strict 2-Supervisor Cap:** Enforced both in the service layer (returning `409 Conflict` for any slot other than 1 or 2) and via a partial unique SQL index (`idx_users_unique_active_supervisor_slot`). Supervisors cannot escalate themselves or manage staff/supervisors/billing.
- **Audit Redaction & Integrity:** Passwords, hashes, tokens, and secrets are automatically redacted before persistence. Each audit event includes a SHA-256 chain hash linking `prev_hash`. Note: hash chaining provides tamper-evidence, not standalone immutability — pair with restricted DB write permissions and independent backups in production.
- **Headers & Input Validation:** All mutations validated through Zod schemas; security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`) applied globally; rate limiting enforced per IP/route group.
