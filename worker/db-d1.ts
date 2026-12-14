import type { Db } from "./db";

// Adapts a D1 binding to the Db interface the services use.
export const d1Db = (d1: D1Database): Db => ({
  async first(sql, params = []) {
    return (await d1.prepare(sql).bind(...params).first()) as never;
  },
  async all(sql, params = []) {
    const result = await d1.prepare(sql).bind(...params).all();
    return result.results as never;
  },
  async run(sql, params = []) {
    await d1.prepare(sql).bind(...params).run();
  },
});
