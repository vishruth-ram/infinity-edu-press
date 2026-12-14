import type { Db } from "../db";
import type { Plan } from "../../shared/types";
import { isValidWebhookSignature } from "../lib/razorpay-signature";

// A student is on the paid plan while their subscription is active, or cancelled
// but still inside the period they already paid for.
export const planFor = async (db: Db, userId: string, now: Date): Promise<Plan> => {
  const row = await db.first<{ status: string; current_period_end: string | null }>(
    "SELECT status, current_period_end FROM subscriptions WHERE user_id = ?",
    [userId],
  );
  if (!row || !row.current_period_end) return "free";
  const paidStatus = row.status === "active" || row.status === "cancelled";
  return paidStatus && new Date(row.current_period_end) > now ? "paid" : "free";
};

type RazorpayEvent = {
  event: string;
  payload?: { subscription?: { entity?: { id: string; current_end?: number } } };
};

const STATUS_BY_EVENT: Record<string, string> = {
  "subscription.activated": "active",
  "subscription.charged": "active",
  "subscription.cancelled": "cancelled",
  "subscription.completed": "completed",
  "subscription.halted": "halted",
};

// Applies a verified Razorpay webhook. Only webhooks change subscription status.
export const applyWebhook = async (
  db: Db,
  rawBody: string,
  signature: string | null,
  secret: string,
): Promise<{ status: number; handled: boolean }> => {
  if (!(await isValidWebhookSignature(rawBody, signature, secret))) return { status: 400, handled: false };

  const event = JSON.parse(rawBody) as RazorpayEvent;
  const entity = event.payload?.subscription?.entity;
  const newStatus = STATUS_BY_EVENT[event.event];
  if (!entity || !newStatus) return { status: 200, handled: false };

  const periodEnd = entity.current_end ? new Date(entity.current_end * 1000).toISOString() : null;
  await db.run(
    "UPDATE subscriptions SET status = ?, current_period_end = COALESCE(?, current_period_end) WHERE razorpay_subscription_id = ?",
    [newStatus, periodEnd, entity.id],
  );
  return { status: 200, handled: true };
};
