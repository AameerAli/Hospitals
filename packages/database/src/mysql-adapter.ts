import type { DatabaseProvider, DatabaseTransaction, ExecutionResult } from './interfaces.js';

// Structural type compatible with `mysql2/promise` Pool
export interface MySqlPoolLike {
  query(sql: string, params?: unknown[]): Promise<[unknown, unknown]>;
  execute(sql: string, params?: unknown[]): Promise<[unknown, unknown]>;
  getConnection(): Promise<{
    query(sql: string, params?: unknown[]): Promise<[unknown, unknown]>;
    execute(sql: string, params?: unknown[]): Promise<[unknown, unknown]>;
    beginTransaction(): Promise<void>;
    commit(): Promise<void>;
    rollback(): Promise<void>;
    release(): void;
  }>;
  end(): Promise<void>;
}

export class MySQLDatabaseProvider implements DatabaseProvider {
  readonly dialect = 'mysql' as const;

  constructor(private readonly pool: MySqlPoolLike) {}

  async query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]> {
    const [rows] = await this.pool.execute(sql, params ?? []);
    return (Array.isArray(rows) ? rows : []) as T[];
  }

  async queryOne<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T | null> {
    const rows = await this.query<T>(sql, params);
    return rows[0] ?? null;
  }

  async execute(sql: string, params?: unknown[]): Promise<ExecutionResult> {
    const [result] = await this.pool.execute(sql, params ?? []);
    const info = result as { affectedRows?: number; insertId?: number };
    return {
      changes: Number(info?.affectedRows ?? 0),
      lastInsertRowid: info?.insertId !== undefined ? String(info.insertId) : null,
    };
  }

  async transaction<T>(callback: (tx: DatabaseTransaction) => Promise<T>): Promise<T> {
    const conn = await this.pool.getConnection();
    try {
      await conn.beginTransaction();
      const tx: DatabaseTransaction = {
        query: async <R = Record<string, unknown>>(sql: string, params?: unknown[]) => {
          const [rows] = await conn.execute(sql, params ?? []);
          return (Array.isArray(rows) ? rows : []) as R[];
        },
        queryOne: async <R = Record<string, unknown>>(sql: string, params?: unknown[]) => {
          const [rows] = await conn.execute(sql, params ?? []);
          return (Array.isArray(rows) ? (rows[0] as R) : null) ?? null;
        },
        execute: async (sql: string, params?: unknown[]) => {
          const [res] = await conn.execute(sql, params ?? []);
          const info = res as { affectedRows?: number; insertId?: number };
          return {
            changes: Number(info?.affectedRows ?? 0),
            lastInsertRowid: info?.insertId !== undefined ? String(info.insertId) : null,
          };
        },
      };
      const result = await callback(tx);
      await conn.commit();
      return result;
    } catch (error) {
      await conn.rollback();
      throw error;
    } finally {
      conn.release();
    }
  }

  async execScript(sql: string): Promise<void> {
    await this.pool.query(sql);
  }

  async healthCheck(): Promise<boolean> {
    const row = await this.queryOne<{ ok: number }>('SELECT 1 as ok');
    return Number(row?.ok) === 1;
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}
