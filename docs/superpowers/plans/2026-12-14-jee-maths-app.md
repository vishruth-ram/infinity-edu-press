# JEE Maths Practice App Implementation Plan

> **For agentic workers:** Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A web app where students practise JEE maths by chapter, with progression levels, random practice, mock tests, free daily limits and Razorpay subscriptions.

**Architecture:** One Cloudflare Worker with Static Assets serves the React SPA and the `/api/*` routes. Data lives in D1. The question bank is converted once from the owner's Drive files into JSON in the repo.

**Tech Stack:** `cf` CLI (Cloudflare, beta) with `cloudflare.config.ts`, Workers Static Assets, D1, React, Vite, TypeScript, Tailwind, KaTeX, Vitest, Razorpay.

**Spec:** `docs/superpowers/specs/2026-12-14-jee-maths-app-design.md`

## Global Constraints
- No `wrangler.toml`/`wrangler.jsonc`. Use `cloudflare.config.ts` and the `cf` CLI only.
- No Pages, no Workers Sites, no `--legacy-assets`.
- Node 22.18+.
- Free plan: 20 questions/day (IST midnight reset), levels 1–2, 1 mock/month. Paid: unlimited.
- Level N+1 unlocks at ≥70% on level N with ≥10 answers. 5 levels per chapter.
- Random practice count presets 5, 10, 20, 30, custom up to 50.
- AI assistant is out of scope until OpenAI approval.

## Tasks

### Task 1: Scaffold project
- Files: `package.json`, `cloudflare.config.ts`, `vite.config.ts`, `tsconfig.json`, `.gitignore`
- Run `cf init`-equivalent scaffold by hand (or the template) with `"type": "module"`, scripts `dev`/`build`/`deploy`/`test`/`typecheck` mapped to `cf dev`, `cf build`, `cf deploy`, `vitest run`, `cf workers types && tsc --noEmit`.
- Verify: `npm run typecheck` passes; `cf --version` works.

### Task 2: Question bank import
- Files: `scripts/import-bank.ts`, `data/questions/*.json`, `scripts/import-bank.test.ts`
- Input: the formatted .docx files (downloaded via Drive tools into `data/source/`, not committed if large).
- Output shape: `{ id, volume, chapter, level, text, options?, answer, solution, flags }`.
- Test: parsing a fixture docx yields the expected question count and fields.

### Task 3: D1 schema
- Files: `migrations/0001_init.sql`
- Tables: `users`, `sessions`, `plans`, `subscriptions`, `attempts`, `attempt_answers`, `daily_usage`, `mock_usage`.
- Verify: `cf d1 migrations apply` on a local DB.

### Task 4: Scoring and level logic (pure functions)
- Files: `worker/lib/scoring.ts`, `worker/lib/levels.ts`, and tests.
- `score(answers): number` with +4 for correct, −1 for wrong, 0 unanswered.
- `isLevelUnlocked(prev: {correct, total}): boolean` with ≥70% and total ≥10.
- Tests: boundary 70% and 9/10 vs 10/10 cases.

### Task 5: Entitlements (free limits)
- Files: `worker/lib/entitlements.ts`, tests.
- `canServeQuestions(user, count, today)` enforces 20/day for free.
- `canStartMock(user, month)` enforces 1/month for free.
- Tests cover free boundary and paid unlimited.

### Task 6: Auth
- Files: `worker/auth/*`, tests.
- Google OAuth and email magic link with secure session cookie. Pick library after Context7 check.
- Tests: session create and validate; logged-out request gets 401.

### Task 7: Practice API
- Files: `worker/routes/practice.ts`, tests.
- `POST /api/practice/start { chapter, level, count }` returns random questions, enforces entitlements, records `daily_usage`.
- `POST /api/practice/answer` records an answer and returns the solution.
- `GET /api/progress` returns per-chapter levels and accuracy.

### Task 8: Mock test API
- Files: `worker/routes/mock.ts`, tests.
- Start a timed mock, submit, return score and review. Counts `mock_usage`.

### Task 9: Billing (Razorpay)
- Files: `worker/routes/billing.ts`, `worker/lib/razorpay.ts`, tests.
- `POST /api/billing/subscribe` creates a subscription and returns the checkout URL.
- `POST /api/billing/webhook` verifies the signature (HMAC SHA256 of raw body with webhook secret) and updates `subscriptions`. Status changes only come from webhooks.

### Task 10: Frontend shell and PWA
- Files: `src/main.tsx`, `src/App.tsx`, `src/pages/*`, `public/manifest.webmanifest`, service worker.
- Pages: sign-in, chapters, practice, mock, results, dashboard, plans. KaTeX renders maths.

### Task 11: Deploy config and verification
- Files: `cloudflare.config.ts` (assets directory, `not_found_handling: "single-page-application"`, `run_worker_first: ["/api/*"]`, D1 binding).
- Verify: `cf build`, `cf deploy --dry-run`, `npm test`, `npm run typecheck`.

## Self-Review
- Spec coverage: levels (Task 4), random practice (Task 7), free limits (Task 5), subscriptions (Task 9), sign-in (Task 6), mock tests (Task 8), PWA (Task 10). AI assistant is deferred by decision.
- Advanced Vol 2 and Vol 4 are not in the import until formatted.
