import { generateKeyPairSync } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { createTestDb } from "../../worker/testing/sqlite-db";
import type { Db } from "../../worker/db";
import { httpDb } from "./d1-http";
import { FOLDER, googleDrive, type Drive, type DriveFile } from "./drive";
import { syncBank } from "./store";
import { makeDocx, para, table } from "./testing/make-docx";

// A volume bank with one chapter. Questions beyond `answered` get no answer, so they are skipped.
const volumeFile = (chapter: string, stems: string[], answered = stems.length, source = "Leader 2026 Test") =>
  makeDocx(
    para(chapter, "Heading1") +
      para("Level 1", "Heading3") +
      stems
        .map((stem, i) => para(`Topic | Single correct | ${source}`) + para(`Q${i + 1}. ${stem}`) + para("(A) a\t(B) b\t(C) c\t(D) d"))
        .join("") +
      para("Answer Key", "Heading1") +
      table(stems.map((_, i) => [String(i + 1), i < answered ? "A" : ""])),
  );

const vol = (n: number) => `JEE_Main_Vol${n}_Maths_Bank.docx`;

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
    fake.add("old", "Final clean (16 Dec)", "root");
    fake.add("new", "Final clean (22 Dec) - JEE Advanced", "root");
    fake.add("topic", "Topic-wise (22 Dec)", "root");
  });

  const sync = () => syncBank(db, fake.drive, "root");
  const put = (id: string, n: number, parent: string, stems: string[], modified = "2026-12-22T00:00:00Z", chapter = `Chapter ${n}`) =>
    fake.add(id, vol(n), parent, docx(volumeFile(chapter, stems), modified));

  it("takes each volume's newest copy from the final folders and ignores everything else", async () => {
    put("a1", 1, "old", ["old limits"], "2026-12-16T00:00:00Z", "Limits");
    put("b1", 2, "old", ["vectors"], "2026-12-16T00:00:00Z", "Vectors");
    put("a2", 1, "new", ["new limits"], "2026-12-22T00:00:00Z", "Limits");
    put("t", 3, "topic", ["topic-wise"]);
    put("r", 4, "root", ["loose"]);
    fake.add("pdf", "JEE_Main_Vol5_Maths_Bank.pdf", "new", docx(volumeFile("Sets", ["pdf"]), "2026-12-22T00:00:00Z"));

    expect((await sync()).failed).toEqual([]);
    expect(await rows(db)).toEqual([
      { chapter: "Limits (JEE Main)", text: "new limits", active: 1 },
      { chapter: "Vectors (JEE Main)", text: "vectors", active: 1 },
    ]);
  });

  it("downloads only what changed, and retires an edited question", async () => {
    const file = put("a", 1, "new", ["before"]);
    await sync();
    await sync();
    expect(fake.downloads).toEqual(["a"]);

    Object.assign(file, docx(volumeFile("Chapter 1", ["after"]), "2026-12-22T05:00:00Z"));
    expect((await sync()).updated).toEqual(["JEE Main Vol 1"]);
    expect(await activeTexts(db)).toEqual(["after"]);
    expect(await rows(db)).toHaveLength(2);
  });

  it("keeps a PYQ volume apart from the practice volume of the same number", async () => {
    put("a1", 1, "new", ["practice one"]);
    fake.add("p1", "JEE_Main_Vol1_Maths_PYQ.docx", "new", docx(volumeFile("Chapter 1", ["past one"]), "2026-12-22T00:00:00Z"));
    await sync();
    expect(await db.all("SELECT text, source_group, volume FROM bank_questions ORDER BY text")).toEqual([
      { text: "past one", source_group: "PYQ", volume: "JEE Main Vol 1 PYQ" },
      { text: "practice one", source_group: "Practice", volume: "JEE Main Vol 1" },
    ]);
  });

  it("reads unchanged volumes again when told to", async () => {
    put("a1", 1, "new", ["one"]);
    await sync();
    fake.downloads.length = 0;
    await syncBank(db, fake.drive, "root", { rereadAll: true });
    expect(fake.downloads).toEqual(["a1"]);
    expect(await activeTexts(db)).toEqual(["one"]);
  });

  it("keeps the previous version when a new one reads badly or cannot be downloaded", async () => {
    const file = put("a", 1, "new", ["keep"]);
    await sync();

    Object.assign(file, docx(volumeFile("Chapter 1", ["x", "y", "z", "u", "v"], 3), "2026-12-22T05:00:00Z"));
    expect((await sync()).failed).toEqual(["JEE Main Vol 1"]);
    expect(await activeTexts(db)).toEqual(["keep"]);

    Object.assign(file, { broken: true, modifiedTime: "2026-12-22T06:00:00Z" });
    expect((await sync()).failed).toEqual(["JEE Main Vol 1"]);
    expect(await activeTexts(db)).toEqual(["keep"]);

    // The file was not marked as read, so a repaired copy is picked up.
    Object.assign(file, { broken: false, ...docx(volumeFile("Chapter 1", ["fixed"]), "2026-12-22T06:00:00Z") });
    await sync();
    expect(await activeTexts(db)).toEqual(["fixed"]);
  });

  it("retires a volume that is gone everywhere, with its chapters and question types", async () => {
    put("a", 1, "new", ["stays"]);
    put("b", 2, "new", ["goes"]);
    await sync();
    fake.nodes.splice(fake.nodes.findIndex((n) => n.id === "b"), 1);
    await sync();
    expect(await activeTexts(db)).toEqual(["stays"]);
    expect(await rows(db)).toHaveLength(2);
    expect(await db.all("SELECT chapter FROM bank_levels")).toEqual([{ chapter: "Chapter 1 (JEE Main)" }]);
    expect(await db.all("SELECT volume FROM bank_sources")).toEqual([{ volume: "JEE Main Vol 1" }]);
  });

  it("stores volumes with more questions than one statement can hold", async () => {
    const file = put("a", 1, "new", Array.from({ length: 130 }, (_, i) => `question ${i}`));
    await sync();
    expect(await activeTexts(db)).toHaveLength(130);
    Object.assign(file, docx(volumeFile("Chapter 1", ["only one"]), "2026-12-22T05:00:00Z"));
    await sync();
    expect(await activeTexts(db)).toEqual(["only one"]);
  });

  it("records each chapter's levels and each question's source", async () => {
    put("a", 1, "new", ["one", "two"]);
    await sync();
    expect(await db.all("SELECT chapter, level FROM bank_levels")).toEqual([{ chapter: "Chapter 1 (JEE Main)", level: 1 }]);
    expect(await db.first("SELECT exam, source, source_group, pick >= 0 AND pick < 1 AS ok FROM bank_questions")).toEqual({
      exam: "main",
      source: "Leader 2026 Test",
      source_group: "Practice",
      ok: 1,
    });
    expect(await db.all("SELECT source_group, questions FROM bank_sources")).toEqual([{ source_group: "Practice", questions: 2 }]);
  });

  it("refuses to remove many volumes at once unless told to", async () => {
    for (let i = 1; i <= 6; i += 1) put(`f${i}`, i, "new", [`q${i}`]);
    await sync();
    for (let i = fake.nodes.length - 1; i >= 0; i -= 1) if (/^f[2-6]$/.test(fake.nodes[i].id)) fake.nodes.splice(i, 1);

    expect((await sync()).failed).toEqual(["5 volumes are missing from Drive, so nothing was removed"]);
    expect(await activeTexts(db)).toHaveLength(6);

    await syncBank(db, fake.drive, "root", { allowBigRemoval: true });
    expect(await activeTexts(db)).toEqual(["q1"]);
    expect(await db.all("SELECT chapter FROM bank_levels")).toHaveLength(1);
  });

  it("retires nothing when the folder looks empty", async () => {
    put("a", 1, "new", ["stays"]);
    await sync();
    fake.nodes.length = 0;
    await expect(sync()).rejects.toThrow("no volume banks");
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

describe("sub-topics", () => {
  it("stores each question's group and counts them per level", async () => {
    const { db } = createTestDb();
    const { drive, add } = fakeDrive();
    add("clean", "Final clean 1", "root");
    add("v1", vol(1), "clean", docx(volumeFile("Probability", ["one", "two"]), "2026-12-02T00:00:00Z"));
    await syncBank(db, drive, "root");
    expect(await db.all("SELECT DISTINCT subtopic, topic FROM bank_questions")).toEqual([{ subtopic: "Topic", topic: "Mixed" }]);
    expect(await db.all("SELECT chapter, topic, level, questions FROM bank_topics")).toEqual([
      { chapter: "Probability (JEE Main)", topic: "Mixed", level: 1, questions: 2 },
    ]);
  });
});
