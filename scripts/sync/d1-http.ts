import type { Db, Row } from "../../worker/db";

// Talks to D1 through Cloudflare's HTTP API, for code that runs outside the Worker.

type Settings = { accountId: string; databaseId: string; token: string };
type Reply = { success: boolean; errors?: { message: string }[]; result?: { results: Row[] }[] };

const ATTEMPTS = 5;

export const httpDb = ({ accountId, databaseId, token }: Settings, fetcher: typeof fetch = fetch): Db => {
  const url = `https://api.cloudflare.com/client/v4/accounts/${accountId}/d1/database/${databaseId}/query`;

  const query = async (sql: string, params: unknown[] = []): Promise<Row[]> => {
    for (let attempt = 1; ; attempt += 1) {
      const response = await fetcher(url, {
        method: "POST",
        headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
        body: JSON.stringify({ sql, params: params.map((p) => (p === null || p === undefined ? null : String(p))) }),
      });
      // Every statement the sync sends is safe to repeat.
      if ((response.status === 429 || response.status >= 500) && attempt < ATTEMPTS) {
        const wait = Number(response.headers.get("retry-after") ?? 10 * attempt);
        await new Promise((resolve) => setTimeout(resolve, wait * 1000));
        continue;
      }
      const reply = (await response.json()) as Reply;
      if (!reply.success) throw new Error(reply.errors?.map((e) => e.message).join("; ") || `D1 failed (${response.status})`);
      return reply.result?.[0]?.results ?? [];
    }
  };

  return {
    async first(sql, params) {
      return ((await query(sql, params))[0] as never) ?? null;
    },
    async all(sql, params) {
      return (await query(sql, params)) as never;
    },
    async run(sql, params) {
      await query(sql, params);
    },
  };
};
