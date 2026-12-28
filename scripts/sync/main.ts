import { httpDb } from "./d1-http";
import { googleDrive } from "./drive";
import { syncBank } from "./store";

const need = (name: string): string => {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name}`);
  return value;
};

const db = httpDb({
  accountId: need("CF_ACCOUNT_ID"),
  databaseId: need("CF_D1_DATABASE_ID"),
  token: need("CF_API_TOKEN"),
});
const result = await syncBank(db, googleDrive(need("GOOGLE_SERVICE_ACCOUNT_JSON")), need("DRIVE_FOLDER_ID"), {
  allowBigRemoval: process.env.ALLOW_BIG_REMOVAL === "true",
  rereadAll: process.env.REREAD_ALL === "true",
});

// Question numbers only: the log is visible to anyone who can see the repository's Actions.
for (const problem of result.failed) console.log(`failed: ${problem}`);
for (const { chapter, n, reason } of result.skipped) console.log(`skipped ${chapter} Q${n}: ${reason}`);
console.log(`updated ${result.updated.length} volumes, failed ${result.failed.length}`);
if (result.failed.length > 0) process.exit(1);
