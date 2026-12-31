export type DatabaseDialect = 'sqlite' | 'd1' | 'postgres' | 'mysql';

export interface ExecutionResult {
  changes: number;
  lastInsertRowid?: number | string | null;
}

export interface DatabaseExecutor {
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
  queryOne<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T | null>;
  execute(sql: string, params?: unknown[]): Promise<ExecutionResult>;
}

export interface DatabaseTransaction extends DatabaseExecutor {
  commit?(): Promise<void>;
  rollback?(): Promise<void>;
}

export interface DatabaseProvider extends DatabaseExecutor {
  readonly dialect: DatabaseDialect;
  transaction<T>(callback: (tx: DatabaseTransaction) => Promise<T>): Promise<T>;
  execScript(sql: string): Promise<void>;
  healthCheck(): Promise<boolean>;
  close(): Promise<void>;
}
