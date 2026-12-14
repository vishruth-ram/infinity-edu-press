import { describe, expect, it } from "vitest";
import { isValidWebhookSignature, signWebhookBody } from "./razorpay-signature";

const body = '{"event":"subscription.activated"}';
const secret = "whsec_test";

describe("Razorpay webhook signature", () => {
  it("accepts a body signed with the webhook secret", async () => {
    const signature = await signWebhookBody(body, secret);
    expect(await isValidWebhookSignature(body, signature, secret)).toBe(true);
  });

  it("rejects a changed body", async () => {
    const signature = await signWebhookBody(body, secret);
    expect(await isValidWebhookSignature(body.replace("activated", "cancelled"), signature, secret)).toBe(false);
  });

  it("rejects a missing or wrong signature", async () => {
    expect(await isValidWebhookSignature(body, null, secret)).toBe(false);
    expect(await isValidWebhookSignature(body, "deadbeef", secret)).toBe(false);
  });
});
