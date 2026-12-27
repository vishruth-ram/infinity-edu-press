import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { attemptQuestions, chapterLevels } from "../bank";
import { d1Db } from "../db-d1";
import type { Db } from "../db";
import type { Env } from "../env";
import { istDay } from "../lib/entitlements";
import { planFor } from "../services/billing";
import { chapterReport, listTests, profileFor, testDetail } from "../services/reports";

export const MCP_SCOPE = "tests:read";

const asText = (value: unknown) => ({ content: [{ type: "text" as const, text: JSON.stringify(value, null, 2) }] });
const failure = (message: string) => ({ isError: true, content: [{ type: "text" as const, text: message }] });
const readOnly = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };

// Builds the MCP server for one signed-in student. Every tool is read-only and only
// ever looks at that student's own data. Answers to a running mock are never returned.
export const buildServer = (db: Db, userId: string, userName: string | null, now: () => Date = () => new Date()) => {
  const server = new McpServer({ name: "infinity-edu-press", title: "Infinity Edupress", version: "1.0.0" });

  server.registerTool(
    "get_my_profile",
    {
      title: "My profile",
      description: "The student's plan (free or paid) and how many practice questions they can still take today.",
      inputSchema: z.object({}),
      annotations: readOnly,
    },
    async () => asText(await profileFor(db, userId, await planFor(db, userId, now()), istDay(now()), userName)),
  );

  server.registerTool(
    "list_my_tests",
    {
      title: "My tests",
      description:
        "Recent practice sessions and mock tests, newest first. Each has an id, kind, chapter, level, exam (main, adv1 or adv2 for mocks, ladder-main-1 and the like for ladder tests, custom for tests built from chosen sub-topics), status, how many questions were answered, and the score for finished mocks. A running mock shows no results.",
      inputSchema: z.object({
        kind: z.enum(["practice", "mock"]).optional().describe("Only this kind of test"),
        limit: z.number().int().min(1).max(50).default(10).describe("How many tests to return"),
      }),
      annotations: readOnly,
    },
    async ({ kind, limit }) => asText(await listTests(db, userId, { kind, limit })),
  );

  server.registerTool(
    "get_test_details",
    {
      title: "Test details",
      description:
        "One test in full: every question with the student's answer, the result and the worked solution. Use an id from list_my_tests. A mock that is still running returns no questions.",
      inputSchema: z.object({ testId: z.string().min(1).describe("The id from list_my_tests") }),
      annotations: readOnly,
    },
    async ({ testId }) => {
      const detail = await testDetail(db, await attemptQuestions(db, testId), userId, testId);
      return detail ? asText(detail) : failure("No test with that id was found for this student.");
    },
  );

  server.registerTool(
    "get_chapter_progress",
    {
      title: "Chapter progress",
      description:
        "For every chapter: the highest unlocked level and the correct and total answers per level. Good for finding weak chapters.",
      inputSchema: z.object({}),
      annotations: readOnly,
    },
    async () => asText(await chapterReport(db, await chapterLevels(db), userId)),
  );

  return server;
};

export const serverFor = (env: Env, props: Record<string, unknown>) => {
  const userId = typeof props.userId === "string" ? props.userId : null;
  if (!userId) throw new Error("missing user");
  const name = typeof props.name === "string" ? props.name : null;
  return buildServer(d1Db(env.DB), userId, name);
};
