# Plan: JEE Maths practice app (infinity-edu-press)

## Context

The repo `vishruth-ram/infinity-edu-press` is empty (no code, no commits). Its description: *"A learning app for people to test their knowledge on JEE-level maths."*

The owner (kanne.the@gmail.com) already has a maths question bank in Google Drive, in folder **"JEE Maths Bank (formatted)"**:
- `JEE Main Maths Bank (formatted).docx`
- `JEE Advanced Vol 1 Maths Bank (formatted).docx` (Algebra I)
- `JEE Advanced Vol 3 Maths Bank (formatted).docx` (Coordinate Geometry, Vectors, 3D)
- Advanced Vol 2 and Vol 4 are **not formatted yet** (only the older unformatted Google Docs exist).
- `Repeats removed.csv` is a duplicate-check report, not questions.
- `Check report.csv` says 3,365 questions were staged and 0 were dropped for having no solution.

Goal: students practise JEE-level maths by chapter and by timed mock tests, see scores and solutions, and track progress. Works in a browser and can be installed on a phone.

## Decisions (from our conversation)

| Topic | Decision | Who chose |
|---|---|---|
| Platform | Web app, installable as a PWA (no native app yet) | User |
| Question source | The Drive question bank, converted once into JSON in the repo | User |
| Sign-in | Google **and** email sign-in (required to save progress) | User |
| Hosting | Cloudflare **Workers with Static Assets** (one Worker: serves the React app and the `/api/*` routes) + **D1** (database). Pages is not used: Cloudflare's own guide moves Pages projects to Workers. | User said "Workers and Pages"; I changed Pages to Workers, see note below |
| CLI | **`cf`** (Cloudflare's CLI, beta) only. No Wrangler config file (`wrangler.toml`/`.jsonc`) and no `wrangler pages` commands. | User (this turn) |
| Deprecated tools | Avoid Workers Sites, `--legacy-assets`, `wrangler pages dev` proxy options, and old Pages adapters. | User (this turn) |
| Guest mode | None. Sign-in is needed to save attempts. | Follows from sign-in choice |
| Practice style | Chapter-wise practice, timed mock tests, solution review | My call (proposal) |

**Note on Pages:** The user's earlier answer said "Workers and Pages". Cloudflare's docs now say new full-stack apps should use Workers with Static Assets, and Pages projects migrate to Workers. So this plan uses only Workers. Tell me if you still want a separate Pages site.

## Approach (recommended)

- **Project setup:** scaffold with `cf init` (new Worker project). Config lives in `cloudflare.config.ts` (typed, via `defineConfig` from `cf/config`). Commands: `cf dev` (local run), `cf build`, `cf deploy`, `cf workers types`, `cf d1 ...`. Node 22.18+ is required (we have 22.23).
- **Frontend:** React + Vite + TypeScript, styled with Tailwind. KaTeX renders the LaTeX maths. Built files are served from the Worker's static assets (`assets.directory`, with `not_found_handling: "single-page-application"`). `run_worker_first` sends `/api/*` to the Worker.
- **Backend:** the same Worker handles `/api/*` routes: auth, saving attempts, scores, and progress. Data lives in **D1** (SQLite). Schema changes use `cf d1 migrations apply`.
- **Checks:** Vite+ for lint, format, and type checks (the `cf init` template sets this up). Vitest with the Cloudflare integration (`cloudflareTest({ config: true })`) to test Worker code.
- **Live logs and single secrets:** `cf` does not support `tail` or single-secret `put` yet. Use `npx wrangler tail <WORKER_NAME>` and `npx wrangler secret put <NAME> --name <WORKER_NAME>` only for those two jobs. Or pass `--secrets-file` to `cf deploy`.
- **Auth:** Google OAuth and email magic link, both handled by the Worker, which sets a secure session cookie. Pick a library such as Better Auth or Auth.js (to be confirmed in Context7 before coding).
- **Question data:** a one-time script reads the formatted `.docx` files and writes `data/questions/*.json` to the repo. Each question has `id`, `volume`, `chapter`, `text` (LaTeX), `options` (if any), `answer`, `solution`, and a flag for "figure described in words only" or "matching lists shown as written".

Alternatives considered and dropped:
- **Store questions in D1 only:** harder to review in git and slower to edit.
- **Generate questions with AI:** extra cost, and answers would need checking. The user chose their own bank.

## Critical files (new, since the repo is empty)

- `package.json` (`"type": "module"`, scripts: `dev` → `cf dev`, `build` → `cf build`, `deploy` → `cf deploy`), `vite.config.ts`, `tsconfig.json`
- `cloudflare.config.ts` (Worker name, compatibility date, assets, D1 binding, entrypoint)
- `src/` frontend: pages for sign-in, chapter list, practice, mock test, results, progress dashboard
- `worker/` API: auth routes, attempts routes, scoring
- `migrations/` D1 migration files (users, sessions, attempts, attempt_answers)
- `scripts/import-bank.ts` (docx → JSON, run once and re-run when the bank changes)
- `data/questions/*.json` (generated)
- `public/manifest.webmanifest` and a service worker (PWA install)
- `.gitignore` includes `.cloudflare/`

## Features (v1)

1. **Sign in** with Google or email.
2. **Progression levels (new):** each chapter has levels, Level 1 to Level 5 (my default). Each level is a set of random questions from the bank for that chapter. Level N+1 unlocks when the student scores **70%+ on Level N** with at least 10 questions answered. Overall level = total levels unlocked across chapters, shown on the dashboard.
3. **Random practice (new):** the student picks the **number of questions** (presets 5, 10, 20, 30, or a custom number up to 50, my default cap). The Worker draws random questions from the chosen chapter and level, with no repeats within a session. Each draw is saved, so repeats across sessions are tracked and avoided when possible.
4. **Chapter practice:** answer one question at a time and see the solution after each answer.
5. **Mock test:** pick a volume or set of chapters, set a timer, get a score at the end. Wrong answers are shown with solutions.
6. **Progress dashboard:** per-chapter accuracy, unlocked levels, and recent attempts.
7. **Installable PWA:** add to home screen on phones.
8. **AI assistant (later, not in v1 build):** a built-in helper that explains solutions. It needs OpenAI's "Sign in with ChatGPT" approval (see below). Until approval, the app shows a "Coming soon" panel.

## Left to the builder (my calls, stated so you can change them)

- Marking: +4 / −1 for single-answer MCQ, matching the JEE Main style. Confirm before we ship.
- Figures described only in words: show the text, with a small note. No drawings for now.
- Email sign-in needs a sending service (Cloudflare Email Service or Resend). Pick when we build.
- Google sign-in needs a Google OAuth client, created by the owner.
- Auth library (Better Auth or Auth.js): check the current docs with Context7 before coding.
- "DOM" in your message: I read it as "deprecated tools or APIs". If you meant something else, tell me.

## AI assistant: "Sign in with ChatGPT" (checked, with limits)

OpenAI's "Sign in with ChatGPT" flow is **not open to hosted apps yet**:
- The open program covers open-source tools and personal projects that run locally. A **paid or hosted** app must join OpenAI's **waitlist** and get access before offering it to users.
- Plan usage is for **Plus and Pro** users only. Free users cannot use their plan this way.
- Branding must use OpenAI's approved labels ("Continue with ChatGPT" or "Sign in with ChatGPT").
- A Workers backend that stores per-user OpenAI tokens is not documented, so this part needs OpenAI's guidance.

**Your decision:** wait for OpenAI approval before building the assistant. We build everything else first. I can't apply on your behalf: you'll need to request a client ID from OpenAI's developer site with your own account.

## Plans: Free and Paid (new)

| Feature | Free | Paid (subscription) |
|---|---|---|
| Questions per day | 20 (resets at midnight IST) | Unlimited |
| Progression levels | Levels 1–2 per chapter | Levels 1–5 per chapter |
| Mock tests | 1 per month | Unlimited |
| AI assistant | Not included | Included (after OpenAI approval) |

- **Price:** not set. You'll choose INR prices (monthly and yearly) before launch. The plan table will read prices from config so they can change without code changes.
- **Enforcement is on the server.** The Worker checks the user's plan and today's usage count before serving questions or starting a mock test. The frontend only displays the limits, so students can't bypass them.
- **Data:** `plans` (free, paid), `subscriptions` (user, plan, status, Razorpay subscription ID, current period end), `daily_usage` (user, date, questions served).
- **Payments: Razorpay Subscriptions.** Students pay with UPI, cards, or net banking in INR. The Worker creates the subscription and sends the student to Razorpay's checkout. Razorpay sends webhooks (payment success, cancelled, failed). The Worker verifies each webhook's signature before it changes a subscription's status. Status changes come only from webhooks, not from the browser.
- **Cancel and downgrade:** the student keeps paid features until the current period ends, then drops to free limits. Previous attempts stay in the history.
- **Testing:** Razorpay test mode with test cards and UPI IDs. A webhook test sends signed sample events with `cf dev`.
- **Sandbox note:** Razorpay's API host is not on this session's network allowlist. Checkout and webhook tests need either a network allowlist change or a test run on your own machine.

## Open questions and risks

- **Advanced Vol 2 and Vol 4** need formatting before they can be imported. The app can ship with Vol 1 and Vol 3 first.
- **Question source:** many questions are tagged to coaching institutes (ALLEN, Narayana, Sri Chaitanya, etc.). If the app is shared publicly, check the rights to use those questions.

## Verification

1. `npm test`: unit tests for the importer (parse a sample docx into JSON), scoring (+4/−1), and timer logic.
2. `cf dev`: run the app locally against a local D1 database. Test sign-in, saving an attempt, and reading progress. Run `cf deploy --dry-run` to check the build without deploying.
3. Playwright end-to-end run: sign in, do one chapter practice, finish a mock test, check the results page. Screenshot at deviceScaleFactor 2.
4. Maths check: open 10 random questions and confirm the LaTeX renders correctly.
5. PWA check: Lighthouse shows installable and offline shell works.
6. Deploy with `cf deploy` (after your approval) and open the live link.

## Next step

Once approved, invoke `superpowers:writing-plans` to turn this into step-by-step tasks, then build. Before that, a short design doc will be written to `docs/superpowers/specs/` in the repo.
