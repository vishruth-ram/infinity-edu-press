import { beforeEach, describe, expect, it } from "vitest";
import { createTestDb } from "../testing/sqlite-db";
import { applyWebhook, planFor } from "./billing";
import { signWebhookBody } from "../lib/razorpay-signature";
import type { Db } from "../db";

const SECRET = "whsec_test";
const NOW = new Date("2026-12-14T06:00:00Z");

const event = (name: string, currentEnd?: number) =>
  JSON.stringify({
    event: name,
    payload: { subscription: { entity: { id: "sub_1", current_end: currentEnd } } },
  });

describe("billing", () => {
  let db: Db;

  beforeEach(async () => {
    ({ db } = createTestDb());
    await db.run("INSERT INTO users (id, email) VALUES ('u1', 'u1@example.com')");
    await db.run("INSERT INTO subscriptions (user_id, razorpay_subscription_id, status) VALUES ('u1', 'sub_1', 'created')");
  });

  it("is free until a webhook activates the subscription", async () => {
    expect(await planFor(db, "u1", NOW)).toBe("free");
    const body = event("subscription.activated", Math.floor(new Date("2027-01-14T06:00:00Z").getTime() / 1000));
    const signature = await signWebhookBody(body, SECRET);
    expect(await applyWebhook(db, body, signature, SECRET)).toEqual({ status: 200, handled: true });
    expect(await planFor(db, "u1", NOW)).toBe("paid");
  });

  it("rejects a webhook with a bad signature and changes nothing", async () => {
    const body = event("subscription.activated", 1900000000);
    const result = await applyWebhook(db, body, "bad", SECRET);
    expect(result.status).toBe(400);
    expect(await planFor(db, "u1", NOW)).toBe("free");
  });

  it("keeps paid access after cancelling until the paid period ends", async () => {
    const periodEnd = Math.floor(new Date("2027-01-14T06:00:00Z").getTime() / 1000);
    const active = event("subscription.activated", periodEnd);
    await applyWebhook(db, active, await signWebhookBody(active, SECRET), SECRET);

    const cancelled = event("subscription.cancelled");
    await applyWebhook(db, cancelled, await signWebhookBody(cancelled, SECRET), SECRET);
    expect(await planFor(db, "u1", NOW)).toBe("paid");
    expect(await planFor(db, "u1", new Date("2027-02-01T00:00:00Z"))).toBe("free");
  });

  it("ignores events it does not track", async () => {
    const body = event("payment.failed");
    expect(await applyWebhook(db, body, await signWebhookBody(body, SECRET), SECRET)).toEqual({
      status: 200,
      handled: false,
    });
  });
});
