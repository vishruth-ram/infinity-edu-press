import { describe, expect, it } from "vitest";
import { createTestDb } from "../testing/sqlite-db";
import { createSession, currentUser, readCookie } from "./session";

describe("sessions", () => {
  it("reads a named cookie", () => {
    const request = new Request("https://x", { headers: { cookie: "a=1; sid=abc%20d; b=2" } });
    expect(readCookie(request, "sid")).toBe("abc d");
    expect(readCookie(request, "missing")).toBeNull();
  });

  it("finds the user for a live session, and nobody after expiry", async () => {
    const { db } = createTestDb();
    await db.run("INSERT INTO users (id, email, name) VALUES ('u1', 'u1@example.com', 'Asha')");
    const now = new Date("2026-12-14T06:00:00Z");
    const sid = await createSession(db, "u1", now);
    const request = new Request("https://x", { headers: { cookie: `sid=${sid}` } });

    expect(await currentUser(db, request, now)).toMatchObject({ id: "u1", email: "u1@example.com" });
    expect(await currentUser(db, request, new Date("2027-02-01T00:00:00Z"))).toBeNull();
  });
});
