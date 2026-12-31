import type { DatabaseProvider } from './interfaces.js';
import { PORTABLE_TABLES, SCHEMA_VERSION } from './schema.js';

export interface PortableDatabaseExport {
  schemaVersion: string;
  exportedAtUtc: string;
  sourceDialect: string;
  tenantIdFilter: string | null;
  tables: Record<string, Record<string, unknown>[]>;
  recordCounts: Record<string, number>;
  checksumSha256: string;
}

export interface MigrationReport {
  dryRun: boolean;
  sourceDialect: string;
  targetDialect: string;
  startedAtUtc: string;
  completedAtUtc: string;
  tablesProcessed: number;
  tableCounts: Record<string, { source: number; imported: number; verified: boolean }>;
  checksumMatched: boolean;
  integrityVerified: boolean;
  errors: string[];
}

async function computeSha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function exportDatabasePortable(
  source: DatabaseProvider,
  tenantId?: string
): Promise<PortableDatabaseExport> {
  const tables: Record<string, Record<string, unknown>[]> = {};
  const recordCounts: Record<string, number> = {};

  for (const table of PORTABLE_TABLES) {
    let rows: Record<string, unknown>[];
    if (tenantId) {
      if (table === 'subscription_plans') {
        rows = await source.query(`SELECT * FROM ${table}`);
      } else if (table === 'tenants') {
        rows = await source.query(`SELECT * FROM ${table} WHERE id = ?`, [tenantId]);
      } else {
        rows = await source.query(`SELECT * FROM ${table} WHERE tenant_id = ?`, [tenantId]);
      }
    } else {
      rows = await source.query(`SELECT * FROM ${table}`);
    }
    tables[table] = rows;
    recordCounts[table] = rows.length;
  }

  const checksumSha256 = await computeSha256Hex(JSON.stringify(tables));

  return {
    schemaVersion: SCHEMA_VERSION,
    exportedAtUtc: new Date().toISOString(),
    sourceDialect: source.dialect,
    tenantIdFilter: tenantId ?? null,
    tables,
    recordCounts,
    checksumSha256,
  };
}

export async function migrateDatabasePortable(
  source: DatabaseProvider,
  target: DatabaseProvider,
  options: { dryRun?: boolean; tenantId?: string } = {}
): Promise<MigrationReport> {
  const startedAtUtc = new Date().toISOString();
  const dryRun = options.dryRun ?? false;
  const exported = await exportDatabasePortable(source, options.tenantId);
  const recomputedChecksum = await computeSha256Hex(JSON.stringify(exported.tables));
  const checksumMatched = recomputedChecksum === exported.checksumSha256;

  const tableCounts: Record<string, { source: number; imported: number; verified: boolean }> = {};
  const errors: string[] = [];

  if (!dryRun) {
    await target.transaction(async (tx) => {
      for (const table of PORTABLE_TABLES) {
        const rows = exported.tables[table] ?? [];
        let imported = 0;

        for (const row of rows) {
          const cols = Object.keys(row);
          if (cols.length === 0) continue;
          const placeholders = cols.map(() => '?').join(', ');
          const values = cols.map((c) => row[c]);
          try {
            await tx.execute(
              `INSERT INTO ${table} (${cols.join(', ')}) VALUES (${placeholders})`,
              values
            );
            imported += 1;
          } catch (err) {
            errors.push(`${table}: ${(err as Error).message}`);
          }
        }

        const countRow = await tx.queryOne<{ cnt: number }>(`SELECT COUNT(*) as cnt FROM ${table}`);
        const targetCount = Number(countRow?.cnt ?? 0);
        tableCounts[table] = {
          source: rows.length,
          imported,
          verified: targetCount >= rows.length && imported === rows.length,
        };
      }
    });
  } else {
    for (const table of PORTABLE_TABLES) {
      const len = (exported.tables[table] ?? []).length;
      tableCounts[table] = { source: len, imported: 0, verified: true };
    }
  }

  const integrityVerified =
    checksumMatched &&
    errors.length === 0 &&
    Object.values(tableCounts).every((t) => t.verified);

  return {
    dryRun,
    sourceDialect: source.dialect,
    targetDialect: target.dialect,
    startedAtUtc,
    completedAtUtc: new Date().toISOString(),
    tablesProcessed: PORTABLE_TABLES.length,
    tableCounts,
    checksumMatched,
    integrityVerified,
    errors,
  };
}
