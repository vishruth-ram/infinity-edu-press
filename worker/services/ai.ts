import type { Plan } from "../../shared/types";
import type { Db } from "../db";
import { AI_LIMITS, istMonth } from "../lib/entitlements";
import { reviewAttempt, type ReviewQuestion } from "./custom";
import { isServiceError, type ServiceError } from "./practice";

// The built-in AI: doubts about a solution, and an analysis of a finished test. The model is
// small, so it is given the official solution to explain rather than asked to solve anything.

export const AI_MODEL = "@cf/ibm-granite/granite-4.0-h-micro";
export const MAX_DOUBT_LENGTH = 500;
const MAX_REPLY_TOKENS = 800;

export type Message = { role: "system" | "user"; content: string };
export type Ask = (messages: Message[]) => Promise<string>;

// The model uses markdown and \[ \] maths even when asked not to; the site draws only $ maths.
export const tidy = (text: string): string =>
  text
    .replace(/\\\[\s*([\s\S]+?)\s*\\\]/g, (_, maths: string) => `$$${maths}$$`)
    .replace(/\\\(\s*([\s\S]+?)\s*\\\)/g, (_, maths: string) => `$${maths}$`)
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/\*\*([^*\n]+)\*\*/g, "$1");

export const readReply = (result: unknown): string => {
  const reply = result as { response?: unknown; choices?: { message?: { content?: unknown } }[] } | null;
  const text = reply?.response ?? reply?.choices?.[0]?.message?.content;
  if (typeof text !== "string" || !text.trim()) throw new Error("the model sent no text");
  return tidy(text.trim());
};

export const workersAi =
  (ai: { run: (model: never, input: never) => Promise<unknown> }): Ask =>
  async (messages) =>
    readReply(await ai.run(AI_MODEL as never, { messages, max_tokens: MAX_REPLY_TOKENS, temperature: 0.2 } as never));

export type Usage = { doubts: { used: number; limit: number }; analyses: { used: number; limit: number } };
export type AiMessage = { questionId: string | null; question: string | null; answer: string };
type Kind = "doubts" | "analyses";

const usageFor = async (db: Db, userId: string, plan: Plan, now: Date): Promise<Usage> => {
  const row = await db.first<{ doubts: number; analyses: number }>(
    "SELECT doubts, analyses FROM ai_usage WHERE user_id = ? AND month = ?",
    [userId, istMonth(now)],
  );
  return {
    doubts: { used: row?.doubts ?? 0, limit: AI_LIMITS[plan].doubts },
    analyses: { used: row?.analyses ?? 0, limit: AI_LIMITS[plan].analyses },
  };
};

// Takes one from the month's allowance before calling the model, in one statement, so that
// two requests at once cannot both take the last one.
const reserve = async (db: Db, userId: string, plan: Plan, kind: Kind, now: Date): Promise<boolean> => {
  const month = istMonth(now);
  await db.run("INSERT INTO ai_usage (user_id, month) VALUES (?, ?) ON CONFLICT (user_id, month) DO NOTHING", [userId, month]);
  const row = await db.first(`UPDATE ai_usage SET ${kind} = ${kind} + 1 WHERE user_id = ? AND month = ? AND ${kind} < ? RETURNING ${kind}`, [
    userId,
    month,
    AI_LIMITS[plan][kind],
  ]);
  return row !== null;
};

const answerWith = async (
  db: Db,
  ask: Ask,
  kind: Kind,
  who: { userId: string; plan: Plan; attemptId: string; questionId: string | null; question: string | null },
  messages: Message[],
  now: Date,
): Promise<{ answer: string; usage: Usage } | ServiceError> => {
  const { userId, plan, attemptId, questionId, question } = who;
  if (!(await reserve(db, userId, plan, kind, now))) return { status: 403, error: "ai_limit_reached" };
  let answer: string;
  try {
    answer = await ask(messages);
  } catch (error) {
    console.error(`AI ${kind}: ${error instanceof Error ? error.message : error}`);
    await db.run(`UPDATE ai_usage SET ${kind} = ${kind} - 1 WHERE user_id = ? AND month = ?`, [userId, istMonth(now)]);
    return { status: 502, error: "ai_unavailable" };
  }
  await db.run(
    "INSERT INTO ai_messages (id, user_id, attempt_id, question_id, question, answer, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
    [crypto.randomUUID(), userId, attemptId, questionId, question, answer, now.toISOString()],
  );
  return { answer, usage: await usageFor(db, userId, plan, now) };
};

// What has already been asked about a test, and what is left this month.
export const aiState = async (
  db: Db,
  userId: string,
  plan: Plan,
  attemptId: string,
  now: Date,
): Promise<{ usage: Usage; messages: AiMessage[] }> => ({
  usage: await usageFor(db, userId, plan, now),
  messages: await db.all<AiMessage>(
    'SELECT question_id AS "questionId", question, answer FROM ai_messages WHERE user_id = ? AND attempt_id = ? ORDER BY rowid',
    [userId, attemptId],
  ),
});

const PLAIN = "Use simple English and short steps. Keep the whole reply under 150 words. No headings, no markdown. Write any maths between single dollar signs in LaTeX.";

const describe = (q: ReviewQuestion): string =>
  [
    `Question: ${q.text}`,
    q.options && `Options:\n${q.options.map((o, i) => `${String.fromCharCode(65 + i)}) ${o}`).join("\n")}`,
    `Correct answer: ${q.answer}`,
    `The student answered: ${q.selected ?? "nothing"}`,
    `Official solution: ${q.solution || "none given"}`,
  ]
    .filter(Boolean)
    .join("\n")
    .slice(0, 8000);

export const askDoubt = async (
  db: Db,
  ask: Ask,
  userId: string,
  plan: Plan,
  input: { attemptId: string; questionId: string; question: string },
  now: Date,
): Promise<{ answer: string; usage: Usage } | ServiceError> => {
  const question = input.question.trim();
  if (!question || question.length > MAX_DOUBT_LENGTH) return { status: 400, error: "bad_request" };
  const review = await reviewAttempt(db, userId, input.attemptId);
  // An unfinished test has hidden solutions, which the AI must not hand out.
  if (isServiceError(review)) return review.error === "attempt_unfinished" ? { status: 409, error: "not_revealed" } : review;
  const found = review.questions.find((q) => q.id === input.questionId);
  if (!found) return { status: 409, error: "not_revealed" };

  return answerWith(
    db,
    ask,
    "doubts",
    { userId, plan, attemptId: input.attemptId, questionId: found.id, question },
    [
      {
        role: "system",
        content: `You help a student preparing for the JEE maths exam understand a solution. Rely on the official solution given. Do not invent a different answer. Answer the doubt directly without repeating the whole solution. Name options by what they say, not by their letters. If the doubt is not about this question or its maths, say you can only help with this question. ${PLAIN}`,
      },
      { role: "user", content: `${describe(found)}\n\nMy doubt: ${question}` },
    ],
    now,
  );
};

export const analyseAttempt = async (
  db: Db,
  ask: Ask,
  userId: string,
  plan: Plan,
  attemptId: string,
  now: Date,
): Promise<{ answer: string; usage: Usage } | ServiceError> => {
  const review = await reviewAttempt(db, userId, attemptId);
  if (isServiceError(review)) return review;
  if (review.questions.length === 0) return { status: 404, error: "no_questions" };

  const saved = await db.first<{ answer: string }>(
    "SELECT answer FROM ai_messages WHERE user_id = ? AND attempt_id = ? AND question_id IS NULL",
    [userId, attemptId],
  );
  if (saved) return { answer: saved.answer, usage: await usageFor(db, userId, plan, now) };

  const summary = [
    `Score: ${review.correct} of ${review.questions.length} correct.`,
    "By sub-topic:",
    ...review.topics.map((t) => `- ${t.chapter}, ${t.topic}: ${t.correct} of ${t.total}`),
    "By question:",
    ...review.questions.map((q, i) => `- Q${i + 1} (${q.topic}, level ${q.level}): ${q.result}`),
  ].join("\n");

  return answerWith(
    db,
    ask,
    "analyses",
    { userId, plan, attemptId, questionId: null, question: null },
    [
      {
        role: "system",
        content: `You are a kind JEE maths coach. From the test results, say what went well, what to work on first, and three next steps. Use only the facts given. ${PLAIN}`,
      },
      { role: "user", content: summary },
    ],
    now,
  );
};
