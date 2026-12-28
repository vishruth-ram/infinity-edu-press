# Turning on the question bank sync

Every hour, GitHub reads your Drive folder and copies changed chapters into the app's database.
You set this up once. It takes about 20 minutes.

**Never paste any of these keys into a chat or commit them to the repository.**

## 1. Give a robot read access to Drive

A "service account" is a robot Google account that only your sync uses.

1. Open https://console.cloud.google.com and pick (or create) a project.
2. Search for **Google Drive API** and press **Enable**.
3. Go to **IAM & Admin → Service Accounts → Create service account**. Name it `bank-sync`. Skip the optional roles.
4. Open it, then **Keys → Add key → Create new key → JSON**. A file downloads.
5. Copy the robot's email address (it ends in `iam.gserviceaccount.com`).
6. In Drive, share your question bank folder with that email as **Viewer**.

## 2. Get the database details from Cloudflare

1. In the Cloudflare dashboard, open **Storage & Databases → D1**.
   If `infinity-edu-press-db` is not there, create it with exactly that name.
2. Copy its **Database ID**, and your **Account ID** (shown on the account's overview page).
3. Go to **My Profile → API Tokens → Create Token → Custom token**.
   Give it one permission: **Account → D1 → Edit**, limited to your account.

## 3. Add five secrets to GitHub

In the repository: **Settings → Secrets and variables → Actions → New repository secret**.

| Name | What to paste |
|---|---|
| `GOOGLE_SERVICE_ACCOUNT_JSON` | The whole contents of the JSON file from step 1 |
| `DRIVE_FOLDER_ID` | The part of your folder's link after `/folders/` (stop before any `?`) |
| `CF_ACCOUNT_ID` | Account ID |
| `CF_D1_DATABASE_ID` | Database ID |
| `CF_API_TOKEN` | The token from step 2 |

## 4. Merge, create the tables, run the first sync

1. Merge the work into `main`. GitHub only runs hourly schedules from `main`.
2. On your computer, in the project folder: `git checkout main`, `git pull`, `npm install`.
3. `npx cf auth login`, then `npx cf d1 migrations apply <Database ID>`.
4. In the repository: **Actions → Sync question bank → Run workflow**.
5. Deploy the app: `npm run deploy`.

## When a run fails

GitHub emails you. Open the run and read the last lines:

- `skipped <chapter> Q12: <reason>` means that one question could not be read, so students do not see it.
- `failed 1` means a whole volume read badly. Students keep the previous version until you fix the file.
- `volumes are missing from Drive` means more than 3 volumes vanished at once, so nothing was removed.
  Check the folder names. If you meant to remove them, run the workflow by hand with **allow_big_removal** ticked.
- `no volume banks found` means the folder is not shared with the robot, or the folders were renamed.

The sync looks for folders whose name starts with **Final clean**, holding files named like
`JEE_Main_Vol1_Maths_Bank.docx` or `JEE_Advanced_Vol1_Maths_Bank.docx`. It takes the newest copy of each
volume. Chapters come from the big headings inside a volume, and each question's source comes from the
third part of its heading line (`Topic | Single correct | Source`).

## Moving from chapter files to volume banks

If you set up the sync before the volume banks, do these in order:

1. Merge into `main`.
2. `npx cf d1 migrations apply <Database ID>`. The site shows no questions until the next step finishes.
3. **Actions → Sync question bank → Run workflow**.
4. `npm run deploy`.

The free plan allows 100,000 database writes a day, and this move can need more. If the run fails with a
limit error, run it again the next day. It carries on from the volumes it finished.

## Adding sub-topics and the AI helper

Do these in order:

1. Merge into `main`. On your computer: `git checkout main`, `git pull`, `npm install`.
2. `npx cf d1 migrations apply <Database ID>`. Do this **before** deploying. An hourly sync that runs
   before this step fails harmlessly and repairs itself on the next run.
3. `npm run deploy`. It adds the Workers AI binding by itself.
4. **Actions → Sync question bank → Run workflow**. It reads every volume again to save the sub-topics.
   Until it finishes, the tree offers whole chapters only.

- Sub-topic groups are written in `shared/subtopics.ts`. After changing them, raise `PARSER_VERSION` in
  `scripts/sync/store.ts` so the next sync regroups the questions.
- Monthly AI limits are `AI_LIMITS` in `worker/lib/entitlements.ts`.
- To try the AI on your own computer, run `npx cf auth login` first. It uses your real Cloudflare account.

## Practice banks and PYQ banks

| Kind | File name (inside a "Final clean" folder) |
|------|------------------------------------------|
| Practice | `JEE_Main_Vol1_Maths_Bank.docx`, `JEE_Advanced_Vol1_Maths_Bank.docx` |
| PYQ | `JEE_Main_Vol1_Maths_PYQ.docx`, `JEE_Advanced_Vol1_Maths_PYQ.docx` |

A PYQ file uses the same layout as a practice bank: chapter as Heading 1, `Level N` headings, a
`Sub-topic | type | source` line, numbered questions, then `Answer Key` and `Solutions`. A question
without a level is skipped. The website shows PYQs as "coming soon" until one PYQ file has synced.

**Changes:** save the change in the Word file. The next sync replaces the old questions. A change made
only in a PDF is not read. To replace everything now, run the workflow and tick `reread_all`.

## Good to know

- A change in Drive shows up within about an hour. GitHub sometimes starts scheduled runs late.
- This repository is public, so the code and run logs can be seen by anyone. Keys stay hidden in secrets,
  and the log shows chapter names and question numbers, never question text.
- GitHub switches off schedules in a public repository after 60 days with no activity.
  If that happens, press **Enable workflow** on the Actions page.
