import { DatabaseSync } from "node:sqlite";
import { readdirSync, readFileSync } from "node:fs";
import type { Db } from "../db";

// A Db backed by an in-memory SQLite database with the real migrations applied.
export const createTestDb = (): { db: Db; raw: DatabaseSync } => {
  const raw = new DatabaseSync(":memory:");
  const folder = new URL("../../migrations/", import.meta.url);
  for (const file of readdirSync(folder).sort()) raw.exec(readFileSync(new URL(file, folder), "utf8"));
  const db: Db = {
    async first(sql, params = []) {
      return (raw.prepare(sql).get(...(params as never[])) as never) ?? null;
    },
    async all(sql, params = []) {
      return raw.prepare(sql).all(...(params as never[])) as never;
    },
    async run(sql, params = []) {
      raw.prepare(sql).run(...(params as never[]));
    },
  };
  return { db, raw };
};
