import { describe, expect, it } from "vitest";
import { googleAuthUrl, googleRedirectUri } from "./google";

describe("Google redirect", () => {
  it("builds the callback from the site the request came from", () => {
    expect(googleRedirectUri("https://infinity-edu-press.vavilapallivishruthram.workers.dev")).toBe(
      "https://infinity-edu-press.vavilapallivishruthram.workers.dev/api/auth/google/callback",
    );
    expect(googleRedirectUri("http://localhost:5173")).toBe("http://localhost:5173/api/auth/google/callback");
  });

  it("puts the same redirect in the sign-in link", () => {
    const url = new URL(googleAuthUrl({ clientId: "id", clientSecret: "s" }, "http://localhost:5173", "st"));
    expect(url.searchParams.get("redirect_uri")).toBe("http://localhost:5173/api/auth/google/callback");
  });
});
