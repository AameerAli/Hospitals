import type { DatabaseProvider, DatabaseTransaction, ExecutionResult } from './interfaces.js';
import { getPostgresSchemaDDL } from './schema.js';

// Structural type compatible with `pg` Pool / Client
export interface PgQueryable {
  query<T = Record<string, unknown>>(text: string, values?: unknown[]): Promise<{ rows: T[]; rowCount: number | null }>;
}

export interface PgClientLike extends PgQueryable {
  release(): void;
}

export interface PgPoolLike extends PgQueryable {
  connect(): Promise<PgClientLike>;
  end(): Promise<void>;
}

/** Translate portable `?` placeholders into PostgreSQL `$1, $2, ...` placeholders. */
export function translatePlaceholdersToPg(sql: string): string {
  let index = 0;
  let inSingleQuote = false;
  let out = '';
  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i];
    if (ch === "'") {
      inSingleQuote = !inSingleQuote;
      out += ch;
    } else if (ch === '?' && !inSingleQuote) {
      index += 1;
      out += `$${index}`;
    } else {
      out += ch;
    }
  }
  return out;
}

export class PostgreSQLDatabaseProvider implements DatabaseProvider {
  readonly dialect = 'postgres' as const;

  constructor(private readonly pool: PgPoolLike) {}

  private normalizeParams(params?: unknown[]): unknown[] {
    if (!params) return [];
    return params.map((p) => (p === undefined ? null : p));
  }

  async query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]> {
    const res = await this.pool.query<T>(translatePlaceholdersToPg(sql), this.normalizeParams(params));
    return res.rows;
  }

  async queryOne<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T | null> {
    const rows = await this.query<T>(sql, params);
    return rows[0] ?? null;
  }

  async execute(sql: string, params?: unknown[]): Promise<ExecutionResult> {
    const res = await this.pool.query(translatePlaceholdersToPg(sql), this.normalizeParams(params));
    return { changes: Number(res.rowCount ?? 0), lastInsertRowid: null };
  }

  async transaction<T>(callback: (tx: DatabaseTransaction) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const tx: DatabaseTransaction = {
        query: async <R = Record<string, unknown>>(sql: string, params?: unknown[]) => {
          const res = await client.query<R>(translatePlaceholdersToPg(sql), this.normalizeParams(params));
          return res.rows;
        },
        queryOne: async <R = Record<string, unknown>>(sql: string, params?: unknown[]) => {
          const res = await client.query<R>(translatePlaceholdersToPg(sql), this.normalizeParams(params));
          return res.rows[0] ?? null;
        },
        execute: async (sql: string, params?: unknown[]) => {
          const res = await client.query(translatePlaceholdersToPg(sql), this.normalizeParams(params));
          return { changes: Number(res.rowCount ?? 0), lastInsertRowid: null };
        },
      };
      const result = await callback(tx);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async execScript(sql: string): Promise<void> {
    await this.pool.query(sql);
  }

  async migrate(): Promise<void> {
    await this.pool.query(getPostgresSchemaDDL());
  }

  async healthCheck(): Promise<boolean> {
    const row = await this.queryOne<{ ok: number }>('SELECT 1 as ok');
    return Number(row?.ok) === 1;
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}
