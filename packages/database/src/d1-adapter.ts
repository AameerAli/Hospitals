import type { DatabaseProvider, DatabaseTransaction, ExecutionResult } from './interfaces.js';
import { SCHEMA_VERSION, SQLITE_MIGRATION_STATEMENTS } from './schema.js';

// Structural type compatible with Cloudflare D1Database binding
export interface D1StatementLike {
  bind(...values: unknown[]): D1StatementLike;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  run(): Promise<{ meta?: { changes?: number; last_row_id?: number } }>;
}

export interface D1DatabaseLike {
  prepare(sql: string): D1StatementLike;
  exec(sql: string): Promise<unknown>;
  batch?(statements: D1StatementLike[]): Promise<unknown[]>;
}

export class D1DatabaseProvider implements DatabaseProvider {
  readonly dialect = 'd1' as const;

  constructor(private readonly d1: D1DatabaseLike) {}

  private normalizeParams(params?: unknown[]): unknown[] {
    if (!params) return [];
    return params.map((p) => {
      if (p === undefined) return null;
      if (typeof p === 'boolean') return p ? 1 : 0;
      return p;
    });
  }

  async query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]> {
    const stmt = this.d1.prepare(sql).bind(...this.normalizeParams(params));
    const result = await stmt.all<T>();
    return result.results ?? [];
  }

  async queryOne<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T | null> {
    const stmt = this.d1.prepare(sql).bind(...this.normalizeParams(params));
    return (await stmt.first<T>()) ?? null;
  }

  async execute(sql: string, params?: unknown[]): Promise<ExecutionResult> {
    const stmt = this.d1.prepare(sql).bind(...this.normalizeParams(params));
    const result = await stmt.run();
    return {
      changes: Number(result.meta?.changes ?? 0),
      lastInsertRowid: result.meta?.last_row_id !== undefined ? String(result.meta.last_row_id) : null,
    };
  }

  // Note: Cloudflare D1 does not support interactive BEGIN/COMMIT across arbitrary awaits.
  // Operations inside this callback execute sequentially; for atomic multi-statement writes
  // in production D1, prefer batch writes or unique constraints.
  async transaction<T>(callback: (tx: DatabaseTransaction) => Promise<T>): Promise<T> {
    const tx: DatabaseTransaction = {
      query: (sql, params) => this.query(sql, params),
      queryOne: (sql, params) => this.queryOne(sql, params),
      execute: (sql, params) => this.execute(sql, params),
    };
    return callback(tx);
  }

  async execScript(sql: string): Promise<void> {
    await this.d1.exec(sql);
  }

  async migrate(): Promise<void> {
    for (const stmt of SQLITE_MIGRATION_STATEMENTS) {
      await this.d1.prepare(stmt).run();
    }
    const existing = await this.queryOne<{ version: string }>(
      'SELECT version FROM schema_migrations WHERE version = ?',
      [SCHEMA_VERSION]
    );
    if (!existing) {
      await this.execute(
        'INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?)',
        [SCHEMA_VERSION, new Date().toISOString()]
      );
    }
  }

  async healthCheck(): Promise<boolean> {
    const row = await this.queryOne<{ ok: number }>('SELECT 1 as ok');
    return row?.ok === 1;
  }

  async close(): Promise<void> {
    // D1 lifecycle is managed by Cloudflare Workers runtime
  }
}
