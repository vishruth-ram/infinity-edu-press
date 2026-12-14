import type { Db } from "../db";

export const SESSION_COOKIE = "sid";
export const SESSION_DAYS = 30;

export type CurrentUser = { id: string; email: string; name: string | null };

export const readCookie = (request: Request, name: string): string | null => {
  const header = request.headers.get("cookie") ?? "";
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return decodeURIComponent(rest.join("="));
  }
  return null;
};

export const currentUser = async (db: Db, request: Request, now: Date): Promise<CurrentUser | null> => {
  const sid = readCookie(request, SESSION_COOKIE);
  if (!sid) return null;
  return db.first<CurrentUser>(
    `SELECT u.id AS id, u.email AS email, u.name AS name
     FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.id = ? AND s.expires_at > ?`,
    [sid, now.toISOString()],
  );
};

export const createSession = async (db: Db, userId: string, now: Date): Promise<string> => {
  const id = crypto.randomUUID();
  const expires = new Date(now.getTime() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await db.run("INSERT INTO sessions (id, user_id, expires_at) VALUES (?, ?, ?)", [id, userId, expires.toISOString()]);
  return id;
};

export const sessionCookie = (sid: string, maxAgeSeconds: number): string =>
  `${SESSION_COOKIE}=${encodeURIComponent(sid)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAgeSeconds}`;
