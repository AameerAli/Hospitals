import type { DatabaseProvider } from '@hospitalos/database';

export type ThresholdLevel = 'ok' | 'info' | 'warning' | 'critical' | 'upgrade' | 'exceeded';

export interface QuotaMetricSummary {
  key: string;
  label: string;
  unit: string;
  period: 'daily' | 'monthly' | 'total';
  used: number;
  freeAllowance: number;
  remaining: number;
  percentUsed: number;
  projectedMonthly: number;
  thresholdLevel: ThresholdLevel;
  estimatedOverageUsd: number;
}

// Reference Cloudflare Free-tier allowances (configurable internal alert limits)
export const FREE_TIER_ALLOWANCES = {
  workerRequestsDaily: 100_000,
  d1RowsReadDaily: 5_000_000,
  d1RowsWrittenDaily: 100_000,
  d1StorageBytes: 5 * 1024 * 1024 * 1024, // 5 GB
  r2StorageBytes: 10 * 1024 * 1024 * 1024, // 10 GB
  r2ClassAMonthly: 1_000_000,
  r2ClassBMonthly: 10_000_000,
};

export function evaluateThreshold(percentUsed: number): ThresholdLevel {
  if (percentUsed >= 100) return 'exceeded';
  if (percentUsed >= 95) return 'upgrade';
  if (percentUsed >= 85) return 'critical';
  if (percentUsed >= 70) return 'warning';
  if (percentUsed >= 50) return 'info';
  return 'ok';
}

export class UsageTracker {
  constructor(private readonly db: DatabaseProvider) {}

  async increment(
    tenantId: string,
    delta: Partial<{
      workerRequests: number;
      dbReads: number;
      dbWrites: number;
      r2ClassA: number;
      r2ClassB: number;
      cacheHits: number;
      cacheMisses: number;
      bytesStored: number;
    }>
  ): Promise<void> {
    const usageDate = new Date().toISOString().slice(0, 10);
    const now = new Date().toISOString();
    const tid = tenantId || 'platform';

    await this.db.execute(
      `INSERT INTO usage_metrics_daily (
        tenant_id, usage_date, worker_requests, db_reads, db_writes,
        r2_class_a, r2_class_b, cache_hits, cache_misses, bytes_stored, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(tenant_id, usage_date) DO UPDATE SET
        worker_requests = worker_requests + excluded.worker_requests,
        db_reads = db_reads + excluded.db_reads,
        db_writes = db_writes + excluded.db_writes,
        r2_class_a = r2_class_a + excluded.r2_class_a,
        r2_class_b = r2_class_b + excluded.r2_class_b,
        cache_hits = cache_hits + excluded.cache_hits,
        cache_misses = cache_misses + excluded.cache_misses,
        bytes_stored = bytes_stored + excluded.bytes_stored,
        updated_at = excluded.updated_at`,
      [
        tid,
        usageDate,
        delta.workerRequests ?? 0,
        delta.dbReads ?? 0,
        delta.dbWrites ?? 0,
        delta.r2ClassA ?? 0,
        delta.r2ClassB ?? 0,
        delta.cacheHits ?? 0,
        delta.cacheMisses ?? 0,
        delta.bytesStored ?? 0,
        now,
      ]
    );
  }

  async getInfrastructureSummary() {
    const today = new Date().toISOString().slice(0, 10);
    const monthPrefix = today.slice(0, 7);
    const dayOfMonth = Math.max(1, new Date().getUTCDate());
    const projectionMultiplier = 30 / dayOfMonth;

    const todayTotals = await this.db.queryOne<Record<string, number>>(
      `SELECT
        COALESCE(SUM(worker_requests), 0) as worker_requests,
        COALESCE(SUM(db_reads), 0) as db_reads,
        COALESCE(SUM(db_writes), 0) as db_writes,
        COALESCE(SUM(cache_hits), 0) as cache_hits,
        COALESCE(SUM(cache_misses), 0) as cache_misses
       FROM usage_metrics_daily WHERE usage_date = ?`,
      [today]
    );

    const monthTotals = await this.db.queryOne<Record<string, number>>(
      `SELECT
        COALESCE(SUM(worker_requests), 0) as worker_requests,
        COALESCE(SUM(db_reads), 0) as db_reads,
        COALESCE(SUM(db_writes), 0) as db_writes,
        COALESCE(SUM(r2_class_a), 0) as r2_class_a,
        COALESCE(SUM(r2_class_b), 0) as r2_class_b,
        COALESCE(SUM(bytes_stored), 0) as bytes_stored
       FROM usage_metrics_daily WHERE usage_date LIKE ?`,
      [`${monthPrefix}%`]
    );

    const mediaRow = await this.db.queryOne<{ total_bytes: number }>(
      'SELECT COALESCE(SUM(size_bytes), 0) as total_bytes FROM media_assets'
    );

    const perTenant = await this.db.query<Record<string, unknown>>(
      `SELECT
        tenant_id,
        SUM(worker_requests) as worker_requests,
        SUM(db_reads) as db_reads,
        SUM(db_writes) as db_writes,
        SUM(r2_class_a) as r2_class_a,
        SUM(r2_class_b) as r2_class_b,
        SUM(cache_hits) as cache_hits,
        SUM(cache_misses) as cache_misses
       FROM usage_metrics_daily
       WHERE usage_date LIKE ?
       GROUP BY tenant_id
       ORDER BY worker_requests DESC`,
      [`${monthPrefix}%`]
    );

    const buildMetric = (
      key: string,
      label: string,
      unit: string,
      period: QuotaMetricSummary['period'],
      used: number,
      freeAllowance: number,
      overageRatePerMillion = 0
    ): QuotaMetricSummary => {
      const percentUsed = freeAllowance > 0 ? Math.min(100, Number(((used / freeAllowance) * 100).toFixed(2))) : 0;
      const projectedMonthly = period === 'daily' ? Math.round(used * 30) : period === 'monthly' ? Math.round(used * projectionMultiplier) : used;
      const overage = Math.max(0, used - freeAllowance);
      const estimatedOverageUsd = overageRatePerMillion > 0 ? Number(((overage / 1_000_000) * overageRatePerMillion).toFixed(4)) : 0;
      return {
        key,
        label,
        unit,
        period,
        used,
        freeAllowance,
        remaining: Math.max(0, freeAllowance - used),
        percentUsed,
        projectedMonthly,
        thresholdLevel: evaluateThreshold(percentUsed),
        estimatedOverageUsd,
      };
    };

    const reqToday = Number(todayTotals?.worker_requests ?? 0);
    const dbReadToday = Number(todayTotals?.db_reads ?? 0);
    const dbWriteToday = Number(todayTotals?.db_writes ?? 0);
    const r2AMonth = Number(monthTotals?.r2_class_a ?? 0);
    const r2BMonth = Number(monthTotals?.r2_class_b ?? 0);
    const r2Bytes = Number(mediaRow?.total_bytes ?? 0);
    const cacheHits = Number(todayTotals?.cache_hits ?? 0);
    const cacheMisses = Number(todayTotals?.cache_misses ?? 0);
    const cacheHitRatio = cacheHits + cacheMisses > 0 ? Number(((cacheHits / (cacheHits + cacheMisses)) * 100).toFixed(1)) : 0;

    const metrics: QuotaMetricSummary[] = [
      buildMetric('worker_requests', 'Worker Requests (Daily)', 'req', 'daily', reqToday, FREE_TIER_ALLOWANCES.workerRequestsDaily, 0.3),
      buildMetric('d1_rows_read', 'D1 Rows Read (Daily)', 'rows', 'daily', dbReadToday, FREE_TIER_ALLOWANCES.d1RowsReadDaily, 0.001),
      buildMetric('d1_rows_written', 'D1 Rows Written (Daily)', 'rows', 'daily', dbWriteToday, FREE_TIER_ALLOWANCES.d1RowsWrittenDaily, 1.0),
      buildMetric('r2_storage', 'R2 Media Storage (Total)', 'bytes', 'total', r2Bytes, FREE_TIER_ALLOWANCES.r2StorageBytes, 0),
      buildMetric('r2_class_a', 'R2 Class A Ops (Writes, Monthly)', 'ops', 'monthly', r2AMonth, FREE_TIER_ALLOWANCES.r2ClassAMonthly, 4.5),
      buildMetric('r2_class_b', 'R2 Class B Ops (Reads, Monthly)', 'ops', 'monthly', r2BMonth, FREE_TIER_ALLOWANCES.r2ClassBMonthly, 0.36),
    ];

    const activeAlerts = metrics
      .filter((m) => m.thresholdLevel !== 'ok')
      .map((m) => ({
        metric: m.label,
        level: m.thresholdLevel,
        percentUsed: m.percentUsed,
        message:
          m.thresholdLevel === 'exceeded'
            ? 'Quota exceeded — enable graceful throttling / upgrade plan.'
            : m.thresholdLevel === 'upgrade'
            ? '95%+ used — strongly recommend upgrading to Workers Paid.'
            : `${m.percentUsed}% of free-tier allowance consumed.`,
      }));

    return {
      date: today,
      month: monthPrefix,
      cacheHitRatio,
      metrics,
      activeAlerts,
      perTenant,
      thresholds: [50, 70, 85, 95, 100],
      estimatedMonthlyOverageUsd: Number(metrics.reduce((acc, m) => acc + m.estimatedOverageUsd, 0).toFixed(4)),
    };
  }
}
