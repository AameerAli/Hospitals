# Cloudflare Free-Tier Optimisation & Scale Readiness

## Shared Infrastructure Model
- **One shared Worker** (`hospitalos-api`) serves all hospital tenants.
- **One shared D1 database** with strict `tenant_id` isolation and tenant-aware indexes.
- **One shared R2 bucket** with `<tenant_id>/<public|private>/<category>/` object prefixes.
- Staging (`wrangler.staging.toml`) and production (`wrangler.paid.toml`) are isolated from development.

## Internal Alert Thresholds
The `UsageTracker` evaluates internal thresholds against reference Cloudflare Free-tier allowances:
- **50%** — `info` (Informational notification)
- **70%** — `warning` (Review high-traffic tenants)
- **85%** — `critical` (Prepare cache tuning or upgrade)
- **95%** — `upgrade` (Recommend switching to Workers Paid)
- **100%** — `exceeded` (Graceful handling / prevent silent loss)

> Note: These percentages are internal application alert thresholds, not guaranteed provider hard limits. Verify current Cloudflare pricing and limits before commercial launch.

## Built-In Cost Optimisations
1. **Aggregated Public Endpoint:** `GET /api/v1/public/:slug/site` returns theme, departments, doctors, services, certificates, testimonials, FAQs, blogs, and pages in one request.
2. **Tenant-Aware Caching:** Responses carry `X-Cache: HIT | MISS` and `Cache-Control: public, max-age=30, stale-while-revalidate=120`.
3. **Idempotent Booking:** Clients send an `Idempotency-Key` header on `POST /api/v1/public/:slug/appointments`; retries replay the original `201` response (`X-Idempotent-Replay: true`) without double-booking or losing submissions.
4. **Zero Mandatory KV:** Works without paid KV bindings; KV can be enabled optionally in `wrangler.paid.toml`.

## Zero-Rewrite Upgrade Profiles
1. **Cloudflare Free** — `infrastructure/cloudflare/wrangler.toml`
2. **Cloudflare Workers Paid** — `infrastructure/cloudflare/wrangler.paid.toml`
3. **Local SQLite** — `DB_PROVIDER=sqlite`
4. **PostgreSQL Self-Hosted** — `infrastructure/docker/docker-compose.yml` + `PostgreSQLDatabaseProvider`
