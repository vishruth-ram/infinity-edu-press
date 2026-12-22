# Drive Question Bank Sync Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Questions edited in Google Drive appear in the app within about an hour, on free plans.

**Architecture:** An hourly GitHub Action reads the Drive folder, converts changed .docx files to questions and writes them to D1 over its HTTP API. The Worker only reads D1. Question rows are never changed or deleted, only marked inactive.

**Tech Stack:** TypeScript, Vitest, tsx, `fflate` (unzip), `fast-xml-parser` (`preserveOrder: true`), `katex` (validation), Cloudflare D1, GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-12-22-drive-bank-sync-design.md`

## Global Constraints
- Free plans only. The Worker never downloads or parses Drive files.
- A question that cannot be read correctly is not shown.
- Levels are the bank's Level 1-4. Free users keep levels 1-2.
- Scoring stays +4 correct, -1 wrong, 0 unanswered. Multiple correct is all or nothing.
- Questions are never deleted. No bank content is committed to git; test fixtures are handmade.
- Secrets only in GitHub Actions secrets: `GOOGLE_SERVICE_ACCOUNT_JSON`, `DRIVE_FOLDER_ID`, `CF_ACCOUNT_ID`, `CF_D1_DATABASE_ID`, `CF_API_TOKEN`.
- Check Context7 before using `fast-xml-parser`, the Drive API or the D1 HTTP API.

## Review Focus
1. A new "Topic-wise (date)" folder that is still being filled: chapters not yet copied keep their last version (Task 4).
2. A chapter with no questions at some level: the next level is not locked forever (Task 5).
3. Numerical answers typed as `63`, `63.0` or ` 63 ` all count; `abc` is wrong (Task 1).
4. Options on one line or on separate lines; `(A)` inside an equation is not an option (Task 3).
5. A Drive folder with more than one page of results: every file is seen (Task 4).

---

### Task 1: Question types, grading, four levels
**Files:** Modify `shared/types.ts`, `worker/lib/levels.ts`, `worker/services/{practice,mock,reports}.ts`, `src/pages/Plans.tsx`, existing tests. Create `worker/lib/grade.ts`, `worker/lib/grade.test.ts`.

**Interfaces (produces):**
- `Question.type: "single" | "multiple" | "numerical"`. `options: string[] | null` (null only for numerical). `answer`: `"B"`, `"A,C"` or `"63"`. Selected answers use the same form.
- `gradeAnswer(q: Pick<Question,"type"|"answer">, selected: string | null): "correct"|"wrong"|"unanswered"`

- [ ] Write `grade.test.ts`: single `"B"`/`"B"` correct, `"A"` wrong; multiple answer `"A,C"` with `"C,A"` correct, `"A"` wrong; numerical `"63"` with `"63.0"` and `" 63 "` correct, `"abc"` wrong; `null` and `""` unanswered.
- [ ] Run `npx vitest run worker/lib/grade.test.ts`; expect FAIL (module missing).
- [ ] Implement; numerical compares `Number()` values within `1e-6`, non-finite is wrong. Use it in the three services in place of `===`.
- [ ] Set `LEVELS_PER_CHAPTER = 4`; update the "caps at 5" test and the "All 5 levels" copy to use the constant. Test letters in existing service tests (`"A"`/`"B"`).
- [ ] `npm test` passes; commit `Grade single, multiple and numerical answers; four levels`.

### Task 2: Word equations to LaTeX
**Files:** Create `scripts/sync/omml.ts`, `scripts/sync/omml.test.ts`. Modify `package.json` (add `fflate`, `fast-xml-parser`), `tsconfig.json` (include `scripts`).

**Interfaces (produces):** `type XmlNode` (the preserveOrder node); `parseXml(xml: string): XmlNode[]`; `ommlToLatex(oMath: XmlNode): string`, throws `UnsupportedMath` on an unknown `m:` element.

- [ ] Tests, each from a handmade `<m:oMath>` string:
  `sSup` → `x^{3}`; `sSub` → `x_{1}`; `sSubSup` → `x_{1}^{2}`; `f` → `\frac{1}{2}`; `rad` → `\sqrt{x}` and with degree `\sqrt[3]{x}`; `d` default → `\left(1,1\right)`, with `begChr="["` `endChr=")"` → `\left[1\right)`; `nary` integral → `\int_{0}^{1}{x}`; `m` 2x2 → `\begin{matrix}a & b \\ c & d\end{matrix}`; `func` → `\sin{x}`; `limLow` → `\lim_{x\to 0}`; empty oMath → `""`; `<m:phant>` throws `UnsupportedMath`.
- [ ] Run; expect FAIL.
- [ ] Implement as a recursive switch. Also handle `limUpp`, `acc`, `bar`, `eqArr`, `groupChr`. Ignore `*Pr` nodes except for the characters above. Escape `% # & { }` in text runs.
- [ ] Run; expect PASS. Commit `Convert Word equations to LaTeX`.

### Task 3: One .docx file to questions
**Files:** Create `scripts/sync/parse.ts`, `scripts/sync/parse.test.ts`, `scripts/sync/testing/make-docx.ts`.

**Interfaces:** consumes `ommlToLatex`. Produces
`parseDocx(bytes: Uint8Array, chapter: string): { questions: Question[]; keyCount: number; skipped: { n: number; reason: string }[] }`
`makeDocx(body: string): Uint8Array` (test helper).

Format: `Level N` heading applies until the next one; a `Sub-topic | Type` line gives the type (`Numerical` → numerical; containing `more` or `multiple` → multiple; else single); `Qn.` starts a question; options `(A)`-`(D)`; then `Answer Key` (table of number, answer pairs) and `Solutions` (`Qn.` blocks ending `Answer: X`). Equations become `$…$`; paragraphs join with `\n`.
`id` = first 16 hex of SHA-256 over chapter, type, level, text, options, answer, solution. `volume` = `"Drive"`, `flags` = `[]`.

- [ ] Tests: a three-question fixture yields levels 1, 1, 2 and types single, single, numerical; options split both from one paragraph and from four; `(A)` inside an equation does not split; key `(C) $$` reads as `C`; key disagreeing with the solution's `Answer:` → skipped `"answer mismatch"`; no answer → `"no answer"`; fewer than four options → `"bad options"`; `UnsupportedMath` → `"unsupported math"`; text containing "missing in the source" → `"missing content"`; a literal `$` in plain text → `"literal dollar"`; LaTeX that `katex.renderToString(…, {throwOnError:true})` rejects → `"bad latex"`; same input gives the same ids.
- [ ] Run; FAIL. Implement. Run; PASS. Commit `Parse a chapter file into questions`.

### Task 4: Sync from Drive into D1
**Files:** Create `migrations/0002_bank.sql`, `scripts/sync/{drive,select,store,d1-http,main}.ts`, `scripts/sync/sync.test.ts`. Modify `worker/testing/sqlite-db.ts` (apply every migration in name order), `package.json` (`"sync": "tsx scripts/sync/main.ts"`).

Schema: `bank_files(file_id TEXT PRIMARY KEY, chapter TEXT NOT NULL, modified_time TEXT NOT NULL)`; `bank_questions(id TEXT PRIMARY KEY, file_id TEXT NOT NULL, chapter TEXT NOT NULL, level INTEGER NOT NULL, type TEXT NOT NULL, text TEXT NOT NULL, options TEXT, answer TEXT NOT NULL, solution TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1)`; index on `(active, chapter, level)`.

**Interfaces (produces):**
- `type DriveFile = { id; name; mimeType; modifiedTime; parents: string[] }`; `type Drive = { list(folderId: string): Promise<DriveFile[]>; download(id: string): Promise<Uint8Array> }`; `googleDrive(serviceAccountJson: string, fetcher?): Drive` (JWT with WebCrypto, scope `drive.readonly`, follows `nextPageToken`).
- `selectChapterFiles(drive, rootId): Promise<{ file: DriveFile; chapter: string }[]>`
- `syncBank(db: Db, drive: Drive, rootId: string): Promise<{ updated: string[]; failed: string[] }>`
- `httpDb({ accountId, databaseId, token }, fetcher?): Db`

Selection: folders named `Topic-wise (…)` under the root; inside them `JEE Main` and `JEE Advanced`; `.docx` only. `NN Name - JEE Main.docx` → chapter `Name (JEE Main)`. Per chapter keep the newest `modifiedTime` across all Topic-wise folders.

- [ ] Tests with an in-memory `Drive` and `createTestDb`: old and new dated folders → new wins, chapter only in the old one is kept; `Old versions` and volume files ignored; unchanged `modifiedTime` → no download; edited question → old row `active=0`, new row `active=1`; parsed below 80% of `keyCount` → old rows stay active, chapter in `failed`, `bank_files` not advanced; download error → same; chapter gone everywhere → retired; empty selection → throws and retires nothing; `googleDrive.list` with a stub returning two pages returns both; `httpDb` posts `{sql, params}` with the bearer token and throws on `success:false`.
- [ ] Run; FAIL. Implement. Per file: upsert new rows (`ON CONFLICT(id) DO UPDATE SET file_id, active=1`), then retire the chapter's other rows, then write `bank_files` last, so a crash is repaired by the next run. `main.ts` logs skipped questions by number and reason, and exits 1 if `failed` is not empty.
- [ ] Run; PASS. Commit `Sync the Drive question bank into D1`.

### Task 5: Worker reads questions from D1
**Files:** Rewrite `worker/bank.ts`, `worker/bank.test.ts`. Modify `worker/http/router.ts`, `worker/mcp/server.ts`, `worker/lib/levels.ts`, `worker/lib/sample.ts` (drop `levelFor` and its test). Delete `data/questions/sample.json`.

**Interfaces (produces):** `chapterLevels(db): Promise<{chapter:string; levels:number[]}[]>`, `poolFor(db, chapter, level)`, `randomQuestions(db, n)`, `questionsByIds(db, ids)`, each returning `Promise<Question[]>` except the first. All but `questionsByIds` see active rows only. `unlockedLevels(stats, available?: number[])`.
Service signatures do not change: the router loads just the rows each call needs and passes them as `bank`.

- [ ] Tests: inactive rows hidden from pool/random/chapters but returned by id; 120 ids return 120 rows (chunk by 90, D1 caps bound parameters); `unlockedLevels` with `available=[1,3]` and level 1 passed → 3.
- [ ] Run; FAIL. Implement and wire router and MCP. `submitMock` and `testDetail` get `questionsByIds` of the attempt's ids.
- [ ] `npm test`, `npm run typecheck`, `npm run build` pass. Commit `Read questions from D1`.

### Task 6: Answering the three types
**Files:** Create `src/components/AnswerInput.tsx`. Modify `src/pages/{Practice,Mock,Chapters}.tsx`.

**Interfaces:** `AnswerInput({ question, value, onChange, disabled }: { question: PublicQuestion; value: string | null; onChange: (v: string | null) => void; disabled?: boolean })`: radios for single, checkboxes for multiple (value sorted, comma joined), a `inputMode="decimal"` text field for numerical.

- [ ] Use it in both pages; show question and solution with `whitespace-pre-line`; Chapters shows "Questions are on the way." when the list is empty.
- [ ] Verify with a Playwright script and stubbed API: answer one of each type in Practice and Mock, assert the request bodies (`"B"`, `"A,C"`, `"63"`), screenshot light and dark.
- [ ] Commit `Answer multiple-correct and numerical questions`.

### Task 7: Schedule, setup guide, real-file check
**Files:** Create `.github/workflows/sync-bank.yml`, `docs/sync-setup.md`.

- [ ] Workflow: `schedule: cron "17 * * * *"` and `workflow_dispatch`; `concurrency: sync-bank`; Node 22; `npm ci`; `npm run sync` with the five secrets.
- [ ] Guide, in plain steps: create the service account and share the folder; create the D1 API token; add secrets; `cf d1 migrations apply`; merge to `main` (schedules run only there); run the workflow once by hand; then deploy.
- [ ] Run `parseDocx` on a real chapter file downloaded outside the repo ("08 Rolle's and Lagrange's Theorem - JEE Main": expect `keyCount` 37). Report parsed and skipped counts and compare three questions by eye with the source. Fix gaps test-first.
- [ ] Commit `Run the bank sync hourly`.
