export type ApiError = { status: number; error: string };

export const api = async <T>(path: string, init?: { method?: string; body?: unknown }): Promise<T> => {
  const response = await fetch(path, {
    method: init?.method ?? (init?.body === undefined ? "GET" : "POST"),
    headers: init?.body === undefined ? undefined : { "content-type": "application/json" },
    body: init?.body === undefined ? undefined : JSON.stringify(init.body),
    credentials: "same-origin",
  });
  const data = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) throw { status: response.status, error: data.error ?? "request_failed" } satisfies ApiError;
  return data as T;
};
