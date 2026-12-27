import { bindings, defineConfig } from "cf/config";
import * as entrypoint from "./worker/index.ts" with { type: "cf-worker" };

export default defineConfig({
  worker: {
    name: "infinity-edu-press",
    entrypoint,
    compatibilityDate: "2026-12-01",
    assets: {
      notFoundHandling: "single-page-application",
      runWorkerFirst: ["/api/*", "/mcp", "/authorize", "/oauth/*", "/.well-known/*"],
    },
    env: {
      ASSETS: bindings.assets(),
      AI: bindings.ai(),
      OAUTH_KV: bindings.kv(),
      DB: bindings.d1({ name: "infinity-edu-press-db" }),
      GOOGLE_CLIENT_ID: bindings.secret(),
      GOOGLE_CLIENT_SECRET: bindings.secret(),
      RAZORPAY_KEY_ID: bindings.secret(),
      RAZORPAY_KEY_SECRET: bindings.secret(),
      RAZORPAY_PLAN_ID: bindings.secret(),
      RAZORPAY_WEBHOOK_SECRET: bindings.secret(),
    },
  },
});
