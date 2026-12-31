import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import type { DatabaseProvider, DatabaseTransaction, ExecutionResult } from './interfaces.js';
import { SCHEMA_VERSION, SQLITE_MIGRATION_STATEMENTS } from './schema.js';

export class SQLiteDatabaseProvider implements DatabaseProvider {
  readonly dialect = 'sqlite' as const;
  private db: DatabaseSync;

  constructor(filePath: string) {
    this.db = new DatabaseSync(filePath);
    this.db.exec('PRAGMA foreign_keys = ON;');
    this.db.exec('PRAGMA journal_mode = WAL;');
    this.db.exec('PRAGMA busy_timeout = 5000;');
  }

  private normalizeParams(params?: unknown[]): SQLInputValue[] {
    if (!params) return [];
    return params.map((p) => {
      if (p === undefined) return null;
      if (typeof p === 'boolean') return p ? 1 : 0;
      return p as SQLInputValue;
    });
  }

  async query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]> {
    const stmt = this.db.prepare(sql);
    return stmt.all(...this.normalizeParams(params)) as T[];
  }

  async queryOne<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T | null> {
    const stmt = this.db.prepare(sql);
    const row = stmt.get(...this.normalizeParams(params));
    return (row as T) ?? null;
  }

  async execute(sql: string, params?: unknown[]): Promise<ExecutionResult> {
    const stmt = this.db.prepare(sql);
    const res = stmt.run(...this.normalizeParams(params));
    return {
      changes: Number(res.changes ?? 0),
      lastInsertRowid: res.lastInsertRowid !== undefined ? String(res.lastInsertRowid) : null,
    };
  }

  async transaction<T>(callback: (tx: DatabaseTransaction) => Promise<T>): Promise<T> {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const result = await callback({
        query: (sql, params) => this.query(sql, params),
        queryOne: (sql, params) => this.queryOne(sql, params),
        execute: (sql, params) => this.execute(sql, params),
      });
      this.db.exec('COMMIT');
      return result;
    } catch (error) {
      try {
        this.db.exec('ROLLBACK');
      } catch {
        // ignore rollback failure if already aborted
      }
      throw error;
    }
  }

  async execScript(sql: string): Promise<void> {
    this.db.exec(sql);
  }

  async migrate(): Promise<void> {
    for (const stmt of SQLITE_MIGRATION_STATEMENTS) {
      this.db.exec(stmt);
    }

    // Additive, idempotent column migrations for existing databases
    const additiveAlters = [
      'ALTER TABLE tenants ADD COLUMN version_number INTEGER NOT NULL DEFAULT 1',
      'ALTER TABLE tenants ADD COLUMN display_name TEXT',
      'ALTER TABLE tenants ADD COLUMN hospital_type TEXT',
      'ALTER TABLE tenants ADD COLUMN website_url TEXT',
      'ALTER TABLE tenants ADD COLUMN google_maps_url TEXT',
      'ALTER TABLE tenants ADD COLUMN hero_banner_url TEXT',
      'ALTER TABLE tenants ADD COLUMN emergency_services_info TEXT',
      "ALTER TABLE tenants ADD COLUMN facilities_json TEXT NOT NULL DEFAULT '[]'",
      "ALTER TABLE tenants ADD COLUMN infrastructure_json TEXT NOT NULL DEFAULT '[]'",
      'ALTER TABLE tenants ADD COLUMN insurance_info TEXT',
      'ALTER TABLE users ADD COLUMN token_version INTEGER NOT NULL DEFAULT 1',
      'ALTER TABLE users ADD COLUMN disabled_reason TEXT',
      'ALTER TABLE users ADD COLUMN disabled_at TEXT',
      'ALTER TABLE users ADD COLUMN disabled_by TEXT',
      "ALTER TABLE theme_configs ADD COLUMN motion_settings_json TEXT NOT NULL DEFAULT '{\"preset\":\"balanced\",\"heroAnimation\":true,\"scrollReveal\":true,\"pointerParallax\":true,\"pageTransitions\":true,\"buttonMicroInteractions\":true,\"durationScale\":1}'",
    ];
    for (const sql of additiveAlters) {
      try {
        this.db.exec(sql);
      } catch {
        // column already exists
      }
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
    this.db.close();
  }
}
