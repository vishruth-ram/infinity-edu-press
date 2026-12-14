// The subset of the D1 API the app uses. Real D1 satisfies it; tests use node:sqlite.
export type Row = Record<string, unknown>;

export type Db = {
  first<T = Row>(sql: string, params?: unknown[]): Promise<T | null>;
  all<T = Row>(sql: string, params?: unknown[]): Promise<T[]>;
  run(sql: string, params?: unknown[]): Promise<void>;
};
