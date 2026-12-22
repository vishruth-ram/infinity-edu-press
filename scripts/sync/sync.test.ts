import { generateKeyPairSync } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { createTestDb } from "../../worker/testing/sqlite-db";
import type { Db } from "../../worker/db";
import { httpDb } from "./d1-http";
import { FOLDER, googleDrive, type Drive, type DriveFile } from "./drive";
import { syncBank } from "./store";
import { makeDocx, para, table } from "./testing/make-docx";

const chapterFile = (stems: string[], answered = stems.length) =>
  makeDocx(
    para("Level 1", "Heading3") +
      stems.map((stem, i) => para("Topic | Single correct") + para(`Q${i + 1}. ${stem}`) + para("(A) a\t(B) b\t(C) c\t(D) d")).join("") +
      para("Answer Key", "Heading1") +
      // Questions beyond `answered` get no answer, so they are skipped.
      table(stems.map((_, i) => [String(i + 1), i < answered ? "A" : ""])),
  );

type Node = DriveFile & { bytes?: Uint8Array; broken?: boolean };

const fakeDrive = () => {
  const nodes: Node[] = [];
  const downloads: string[] = [];
  const add = (id: string, name: string, parent: string, extra: Partial<Node> = {}) => {
    const node: Node = { id, name, parents: [parent], mimeType: FOLDER, modifiedTime: "2026-12-01T00:00:00Z", ...extra };
    nodes.push(node);
    return node;
  };
  const drive: Drive = {
    list: async (folder) => nodes.filter((n) => n.parents.includes(folder)),
    download: async (id) => {
      downloads.push(id);
      const node = nodes.find((n) => n.id === id)!;
      if (node.broken) throw new Error("network");
      return node.bytes!;
    },
  };
  return { drive, add, nodes, downloads };
};

const docx = (bytes: Uint8Array, modifiedTime: string) => ({ bytes, modifiedTime, mimeType: "application/docx" });
const rows = (db: Db) =>
  db.all<{ chapter: string; text: string; active: number }>(
    "SELECT chapter, text, active FROM bank_questions ORDER BY chapter, text",
  );
const activeTexts = async (db: Db) => (await rows(db)).filter((r) => r.active).map((r) => r.text);

describe("syncBank", () => {
  let db: Db;
  let fake: ReturnType<typeof fakeDrive>;

  beforeEach(() => {
    ({ db } = createTestDb());
    fake = fakeDrive();
    fake.add("old", "Topic-wise (16 Dec)", "root");
    fake.add("old-main", "JEE Main", "old");
    fake.add("new", "Topic-wise (22 Dec)", "root");
    fake.add("new-main", "JEE Main", "new");
  });

  const sync = () => syncBank(db, fake.drive, "root");

  it("takes each chapter's newest copy and ignores everything else", async () => {
    fake.add("a1", "01 Limits - JEE Main.docx", "old-main", docx(chapterFile(["old limits"]), "2026-12-16T00:00:00Z"));
    fake.add("b1", "02 Vectors - JEE Main.docx", "old-main", docx(chapterFile(["vectors"]), "2026-12-16T00:00:00Z"));
    fake.add("a2", "01 Limits - JEE Main.docx", "new-main", docx(chapterFile(["new limits"]), "2026-12-22T00:00:00Z"));
    fake.add("pdf", "03 Matrices - JEE Main.pdf", "new-main", docx(chapterFile(["pdf"]), "2026-12-22T00:00:00Z"));
    fake.add("old-versions", "Old versions", "new-main");
    fake.add("o", "04 Sets - JEE Main.docx", "old-versions", docx(chapterFile(["ancient"]), "2026-12-23T00:00:00Z"));
    fake.add("v", "JEE Main Vol 1.docx", "root", docx(chapterFile(["volume"]), "2026-12-23T00:00:00Z"));

    expect((await sync()).failed).toEqual([]);
    expect(await rows(db)).toEqual([
      { chapter: "Limits (JEE Main)", text: "new limits", active: 1 },
      { chapter: "Vectors (JEE Main)", text: "vectors", active: 1 },
    ]);
  });

  it("downloads only what changed, and retires an edited question", async () => {
    const file = fake.add("a", "01 Limits - JEE Main.docx", "new-main", docx(chapterFile(["before"]), "2026-12-22T00:00:00Z"));
    await sync();
    await sync();
    expect(fake.downloads).toEqual(["a"]);

    Object.assign(file, docx(chapterFile(["after"]), "2026-12-22T05:00:00Z"));
    expect((await sync()).updated).toEqual(["Limits (JEE Main)"]);
    expect(await rows(db)).toEqual([
      { chapter: "Limits (JEE Main)", text: "after", active: 1 },
      { chapter: "Limits (JEE Main)", text: "before", active: 0 },
    ]);
  });

  it("keeps the previous version when a new one reads badly or cannot be downloaded", async () => {
    const file = fake.add("a", "01 Limits - JEE Main.docx", "new-main", docx(chapterFile(["keep"]), "2026-12-22T00:00:00Z"));
    await sync();

    Object.assign(file, docx(chapterFile(["x", "y", "z", "u", "v"], 3), "2026-12-22T05:00:00Z"));
    expect((await sync()).failed).toEqual(["Limits (JEE Main)"]);
    expect(await activeTexts(db)).toEqual(["keep"]);

    Object.assign(file, { broken: true, modifiedTime: "2026-12-22T06:00:00Z" });
    expect((await sync()).failed).toEqual(["Limits (JEE Main)"]);
    expect(await activeTexts(db)).toEqual(["keep"]);

    // The file was not marked as read, so a repaired copy is picked up.
    Object.assign(file, { broken: false, ...docx(chapterFile(["fixed"]), "2026-12-22T06:00:00Z") });
    await sync();
    expect(await activeTexts(db)).toEqual(["fixed"]);
  });

  it("retires a chapter that is gone everywhere", async () => {
    fake.add("a", "01 Limits - JEE Main.docx", "new-main", docx(chapterFile(["stays"]), "2026-12-22T00:00:00Z"));
    fake.add("b", "02 Vectors - JEE Main.docx", "new-main", docx(chapterFile(["goes"]), "2026-12-22T00:00:00Z"));
    await sync();
    fake.nodes.splice(fake.nodes.findIndex((n) => n.id === "b"), 1);
    await sync();
    expect(await activeTexts(db)).toEqual(["stays"]);
    expect(await rows(db)).toHaveLength(2);
  });

  it("stores chapters with more questions than one statement can hold", async () => {
    const stems = Array.from({ length: 130 }, (_, i) => `question ${i}`);
    const file = fake.add("a", "01 Limits - JEE Main.docx", "new-main", docx(chapterFile(stems), "2026-12-22T00:00:00Z"));
    await sync();
    expect(await activeTexts(db)).toHaveLength(130);
    Object.assign(file, docx(chapterFile(["only one"]), "2026-12-22T05:00:00Z"));
    await sync();
    expect(await activeTexts(db)).toEqual(["only one"]);
  });

  it("records which levels each chapter has", async () => {
    fake.add("a", "01 Limits - JEE Main.docx", "new-main", docx(chapterFile(["one"]), "2026-12-22T00:00:00Z"));
    await sync();
    expect(await db.all("SELECT chapter, level FROM bank_levels")).toEqual([{ chapter: "Limits (JEE Main)", level: 1 }]);
    expect(await db.first("SELECT exam, pick >= 0 AND pick < 1 AS ok FROM bank_questions")).toEqual({ exam: "main", ok: 1 });
  });

  it("refuses to remove many chapters at once unless told to", async () => {
    for (let i = 1; i <= 6; i += 1) {
      fake.add(`f${i}`, `0${i} Chapter${i} - JEE Main.docx`, "new-main", docx(chapterFile([`q${i}`]), "2026-12-22T00:00:00Z"));
    }
    await sync();
    for (let i = fake.nodes.length - 1; i >= 0; i -= 1) if (/^f[2-6]$/.test(fake.nodes[i].id)) fake.nodes.splice(i, 1);

    expect((await sync()).failed).toEqual(["5 chapters are missing from Drive, so nothing was removed"]);
    expect(await activeTexts(db)).toHaveLength(6);

    await syncBank(db, fake.drive, "root", { allowBigRemoval: true });
    expect(await activeTexts(db)).toEqual(["q1"]);
    expect(await db.all("SELECT chapter FROM bank_levels")).toHaveLength(1);
  });

  it("retires nothing when the folder looks empty", async () => {
    fake.add("a", "01 Limits - JEE Main.docx", "new-main", docx(chapterFile(["stays"]), "2026-12-22T00:00:00Z"));
    await sync();
    fake.nodes.length = 0;
    await expect(sync()).rejects.toThrow("no chapter files");
    expect(await activeTexts(db)).toEqual(["stays"]);
  });
});

describe("googleDrive", () => {
  it("signs in and follows every page of a listing", async () => {
    const { privateKey } = generateKeyPairSync("rsa", {
      modulusLength: 2048,
      privateKeyEncoding: { type: "pkcs8", format: "pem" },
      publicKeyEncoding: { type: "spki", format: "pem" },
    });
    const fetcher = (async (input: string | URL | Request) => {
      const url = new URL(String(input));
      if (url.hostname === "oauth2.googleapis.com") return Response.json({ access_token: "t", expires_in: 3600 });
      const second = url.searchParams.get("pageToken") === "next";
      return Response.json({ files: [{ id: second ? "b" : "a" }], nextPageToken: second ? undefined : "next" });
    }) as typeof fetch;

    const drive = googleDrive(JSON.stringify({ client_email: "bot@example.com", private_key: privateKey }), fetcher);
    expect((await drive.list("root")).map((f) => f.id)).toEqual(["a", "b"]);
  });
});

describe("httpDb", () => {
  const settings = { accountId: "acc", databaseId: "db", token: "secret" };

  it("posts the query, retries when rate limited and returns rows", async () => {
    const seen: { url: string; auth: string | null; body: unknown }[] = [];
    const fetcher = (async (url: string, init: RequestInit) => {
      seen.push({ url, auth: new Headers(init.headers).get("authorization"), body: JSON.parse(String(init.body)) });
      if (seen.length === 1) return new Response("", { status: 429, headers: { "retry-after": "0" } });
      return Response.json({ success: true, result: [{ results: [{ n: 1 }] }] });
    }) as unknown as typeof fetch;

    expect(await httpDb(settings, fetcher).all("SELECT ?, ?", [2, null])).toEqual([{ n: 1 }]);
    expect(seen).toHaveLength(2);
    expect(seen[1]).toEqual({
      url: "https://api.cloudflare.com/client/v4/accounts/acc/d1/database/db/query",
      auth: "Bearer secret",
      body: { sql: "SELECT ?, ?", params: ["2", null] },
    });
  });

  it("throws when Cloudflare refuses the query", async () => {
    const fetcher = (async () => Response.json({ success: false, errors: [{ message: "bad sql" }] })) as unknown as typeof fetch;
    await expect(httpDb(settings, fetcher).run("NOPE")).rejects.toThrow("bad sql");
  });
});
