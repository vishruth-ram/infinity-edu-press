# Learning path redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. The owner approved building straight after the design (method: native, in this session).

**Goal:** A Brilliant-style learning path with onboarding, recommendations and chapter explanations.

**Architecture:** Topic tree and explanations are shared static data matched to bank chapter names by keyword. The Worker stores a small profile, runs the quick check and ranks chapters. React pages render the path.

**Tech Stack:** React 19, react-router 7, Tailwind 4, D1, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-27-learning-path-redesign-design.md`

## Global Constraints
- Quick check: 10 questions, once per IST day, does not touch `daily_usage`.
- Confidence per area: 1 (lost), 2 (okay), 3 (confident). Recommend 3 chapters.
- No floating bubbles, sticky bottom sheets or modals. Light and dark on every screen.
- Own icons only; nothing copied from the references.

## Review Focus
- Chapter name matching no keyword: listed under "More topics", no explanation.
- Empty bank: home and onboarding still work and say questions are on the way.
- Unsubmitted or repeated quick check: a second start the same day is refused with a clear message.
- Skipped onboarding: home shows no recommendations, offers to start it.
- Student with a chosen exam that has no chapters: recommend from all chapters.

### Task 1: Topic tree and explanations
**Files:** `shared/topics.ts`, `shared/topics.test.ts`
**Produces:** `AREAS: {id,title,blurb}[]`, `type AreaId`, `describeChapter(chapter: string): {title: string, exam: "main"|"advanced"|null, area: AreaId, guide: Guide|null}`, `type Guide = {about, why, subtopics: {name, idea}[], formulas: string[]}` (formulas are `$...$` LaTeX).
- [ ] Tests: suffix gives exam and clean title; "Inverse Trigonometric Functions" is trigonometry not algebra; "Definite Integration" is calculus; unknown name is area `more`, guide null; every formula renders in KaTeX.
- [ ] Implement, run, commit.

### Task 2: Profile, quick check, recommendations
**Files:** `migrations/0005_profile.sql`, `worker/services/onboarding.ts` + test, `worker/http/router.ts`, `worker/services/progress.ts`
**Produces:** `GET /api/profile` → `{profile: {track,confidence,completed}|null, recommendations: {chapter,reason,level}[], checkAvailable: boolean}`; `POST /api/profile {track: "main"|"advanced"|"both", confidence: Record<AreaId,1|2|3>}`; `POST /api/onboarding/check` → `Started` (`attemptId, questions, durationMinutes`), submitted through `/api/mock/submit`; attempts `exam='check'`.
- [ ] Tests: ranking puts a low-scoring chapter above a confident untested one; reasons name the score or the confidence; track filters chapters with fallback; second check same day is `403 check_done_today`; daily_usage unchanged; check not counted in `testsTaken`.
- [ ] Implement, run, commit.

### Task 3: Theme and shell
**Files:** `src/index.css`, `src/components/ui.tsx`, `src/components/Shell.tsx`, `src/App.tsx`
- [ ] Reference-style tokens (white / near-black, violet, green), pressable buttons, progress bar, area icons; top bar in normal flow. Typecheck, commit.

### Task 4: Path pages and onboarding
**Files:** `src/pages/{Learn,Area,Chapter,Onboarding}.tsx`, `src/components/Path.tsx`, delete `src/pages/Chapters.tsx`
- [ ] Routes `/`, `/area/:area`, `/chapter/:chapter`, `/start`. Typecheck, commit.

### Task 5: Restyle the other screens
**Files:** `Practice`, `Mock`, `Ladder`, `Progress`, `Plans`, `Connect`, `TimedTest`, `AnswerInput`, `SourcePicker`
- [ ] Practice and tests use a focus layout with a progress bar. Typecheck, test, commit.

### Task 6: Look at it
- [ ] Playwright screenshots of every screen, both themes, desktop and phone, API mocked; fix what looks wrong. Smoke-test the real Worker with a local D1. `npm test`, `npm run typecheck`, `npm run build`. Push.
