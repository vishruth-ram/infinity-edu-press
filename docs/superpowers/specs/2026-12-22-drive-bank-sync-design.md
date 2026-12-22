# Design: sync the Drive question bank on a timer

Status: waiting for the owner's approval. Nothing here is built.

## Why
The owner's question bank lives in a Google Drive folder and its files change all the time.
The app today bundles four placeholder questions at build time. Students should get the
current Drive questions without anyone redeploying, on Cloudflare's free plan.

## Goals
- Changes in Drive show up in the app within about an hour.
- Stays on free plans.
- Maths is shown correctly. A question that cannot be read correctly is not shown.

## Not doing
Editing questions in the app, reading PDFs, an admin screen.

## Approaches
| Approach | Trade-off | Verdict |
|---|---|---|
| Read Drive while a student practises | Instant, but unpacking a .docx needs far more than the free 10 ms of CPU | Dropped |
| Cloudflare timer does the conversion | Same 10 ms limit applies to cron triggers | Dropped on the free plan |
| GitHub Actions on a schedule converts, writes to D1 | Free, tested code in this repo; runs can start late; needs two secrets | **Proposed** |
| Google Apps Script converts and sends to the app | Easiest Google sign-in, but the code lives outside the repo | Backup |

The owner chose timed updates on the free plan. GitHub Actions is the builder's proposal.

## How it works
1. Every hour a GitHub Action lists the whole shared folder, all subfolders.
2. It compares each file's modified time with the last synced one and downloads only changes.
3. It unzips the .docx, turns Word equations (OMML) into LaTeX, and splits questions,
   answer key and solutions.
4. It writes the results to D1. The Worker only reads D1.

**Which copy wins.** The folder holds several copies of the same bank (volume books, "Final
clean", "Topic-wise", old versions). The sync reads the newest "Topic-wise (date)" folder,
including "JEE Main" and "JEE Advanced", and ignores the rest, so no question appears twice.
A newer dated folder takes over automatically.

## Rules
- A file that fails to parse, or yields far fewer questions than its answer key, leaves the
  previous version in place and fails the run so GitHub reports it.
- Questions are never deleted, only retired, so past attempts keep their answers.
  A question's ID comes from its content, so an edited question is a new question.
- A test already in progress is graded against what the student was shown.
- Skip questions with a missing answer, missing table or unknown equation type.
- Levels are the bank's own Level 1-4. They replace the app's made-up five, including the
  landing page wording. Free users keep levels 1-2.
- Answer types: single correct and matching (pick one), multiple correct (tick all, all or
  nothing), numerical (type a number).
- Chapters from Main and Advanced are listed separately.

## Checked, and not yet checked
- Checked: one chapter file has 695 Word equations of 8 kinds and no drawings.
- Not checked: other chapter files, so the converter may meet more kinds.

## Owner setup
1. Create a Google service account with read-only Drive access, and share the folder with it.
2. Create a Cloudflare API token that can edit D1.
3. Save both as GitHub repository secrets.

## Left to the builder
XML and unzip libraries, table layout, test fixtures (handmade, so bank content stays out of git).

## Open risk
Many questions are tagged with coaching institutes. The owner should confirm they may publish them.
