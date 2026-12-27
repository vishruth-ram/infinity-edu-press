import type { Env } from "../env";
import { d1Db } from "../db-d1";
import type { Db } from "../db";
import { attemptQuestions, chapterLevels, paperFor, poolFor, sourceGroups } from "../bank";
import { ladderState, startLadder, LADDER } from "../services/ladder";
import { studentReport } from "../services/progress";
import { checkAvailable, parseProfile, profileFor, recommend, saveProfile, startCheck } from "../services/onboarding";
import { json, readJson } from "./json";
import { createSession, currentUser, readCookie, sessionCookie, SESSION_DAYS } from "./session";
import { googleAuthUrl, googleProfile } from "./google";

const googleConfig = (env: Env) => ({ clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET });
import { createRazorpaySubscription } from "./razorpay";
import { planFor, applyWebhook } from "../services/billing";
import { startPractice, answerQuestion, progressFor, isServiceError } from "../services/practice";
import { startMock, submitMock } from "../services/mock";
import { CUSTOM, customTest, reviewAttempt, topicTree, type TopicPick } from "../services/custom";
import { aiState, analyseAttempt, askDoubt, workersAi } from "../services/ai";
import { isExam } from "../lib/exams";
import { unlockedLevels } from "../lib/levels";
import { questionsLeftToday, istDay } from "../lib/entitlements";

const fail = (error: { status: number; error: string }) => json({ error: error.error }, error.status);

// Only same-site paths may be used after sign-in, so the login cannot send people elsewhere.
const safeNext = (value: string | null): string | null =>
  value && value.startsWith("/") && !value.startsWith("//") && !value.includes("\\") ? value : null;

// The sources the student ticked. Anything else in the request is ignored.
const chosenSources = (body: unknown): string[] => {
  const sources = (body as { sources?: unknown } | null)?.sources;
  return Array.isArray(sources) ? sources.filter((s): s is string => typeof s === "string").slice(0, 10) : [];
};

const chosenPicks = (value: unknown): TopicPick[] | null => {
  if (!Array.isArray(value) || value.length === 0 || value.length > CUSTOM.maxPicks) return null;
  const valid = value.every(
    (p) => typeof p?.chapter === "string" && (p.topic === null || typeof p.topic === "string"),
  );
  return valid ? value.map((p) => ({ chapter: p.chapter as string, topic: p.topic as string | null })) : null;
};

export const handleApi = async (request: Request, env: Env, now = new Date(), fetcher: typeof fetch = fetch): Promise<Response> => {
  const url = new URL(request.url);
  const db: Db = d1Db(env.DB);
  const path = url.pathname;
  const method = request.method;

  // Sign-in
  if (method === "GET" && path === "/api/auth/google") {
    const state = crypto.randomUUID();
    const headers = new Headers({ location: googleAuthUrl(googleConfig(env), url.origin, state) });
    const next = safeNext(url.searchParams.get("next"));
    if (next) headers.append("set-cookie", `return_to=${encodeURIComponent(next)}; Path=/api/auth; HttpOnly; Secure; SameSite=Lax; Max-Age=600`);
    headers.append("set-cookie", `oauth_state=${state}; Path=/api/auth; HttpOnly; Secure; SameSite=Lax; Max-Age=600`);
    return new Response(null, { status: 302, headers });
  }
  if (method === "GET" && path === "/api/auth/google/callback") {
    const state = url.searchParams.get("state");
    const code = url.searchParams.get("code");
    if (!code || !state || readCookie(request, "oauth_state") !== state) return json({ error: "bad_state" }, 400);
    const profile = await googleProfile(googleConfig(env), url.origin, code, fetcher);
    if (!profile || !profile.emailVerified) return json({ error: "google_sign_in_failed" }, 400);
    await db.run("INSERT INTO users (id, email, name) VALUES (?, ?, ?) ON CONFLICT (email) DO UPDATE SET name = excluded.name", [
      crypto.randomUUID(),
      profile.email,
      profile.name,
    ]);
    const user = await db.first<{ id: string }>("SELECT id FROM users WHERE email = ?", [profile.email]);
    const sid = await createSession(db, user!.id, now);
    const next = safeNext(readCookie(request, "return_to"));
    const headers = new Headers({ location: `${url.origin}${next ?? "/"}` });
    headers.append("set-cookie", "return_to=; Path=/api/auth; Max-Age=0");
    headers.append("set-cookie", sessionCookie(sid, SESSION_DAYS * 24 * 60 * 60));
    headers.append("set-cookie", "oauth_state=; Path=/api/auth; Max-Age=0");
    return new Response(null, { status: 302, headers });
  }
  if (method === "POST" && path === "/api/auth/email") {
    // Email sign-in needs an email provider chosen first (see the plan). Until then, refuse clearly.
    return json({ error: "email_sign_in_not_configured" }, 501);
  }
  if (method === "POST" && path === "/api/auth/logout") {
    const headers = new Headers({ "content-type": "application/json" });
    headers.append("set-cookie", sessionCookie("", 0));
    return new Response(JSON.stringify({ ok: true }), { headers });
  }

  // Razorpay webhook: no session, verified by signature instead.
  if (method === "POST" && path === "/api/billing/webhook") {
    const raw = await request.text();
    const result = await applyWebhook(db, raw, request.headers.get("x-razorpay-signature"), env.RAZORPAY_WEBHOOK_SECRET);
    return json({ ok: result.status === 200 }, result.status);
  }

  // Everything below needs a signed-in student.
  if (!path.startsWith("/api/")) return json({ error: "not_found" }, 404);
  const user = await currentUser(db, request, now);
  if (!user) return json({ error: "sign_in_required" }, 401);
  const plan = await planFor(db, user.id, now);
  const today = istDay(now);

  if (method === "GET" && path === "/api/me") {
    const usage = await db.first<{ questions_served: number }>("SELECT questions_served FROM daily_usage WHERE user_id = ? AND day = ?", [user.id, today]);
    const left = questionsLeftToday(plan, usage?.questions_served ?? 0);
    return json({ user, plan, questionsLeftToday: Number.isFinite(left) ? left : null });
  }

  if (method === "GET" && path === "/api/chapters") {
    const progress = await progressFor(db, user.id);
    const chapters = (await chapterLevels(db)).map(({ chapter, levels }) => {
      const levelStats = progress.find((p) => p.chapter === chapter)?.levels ?? {};
      return { chapter, levels, unlockedLevels: unlockedLevels(levelStats, levels) };
    });
    return json({ chapters });
  }

  if (method === "GET" && path === "/api/progress") return json({ chapters: await progressFor(db, user.id) });

  if (method === "GET" && path === "/api/sources") return json({ sources: await sourceGroups(db) });
  if (method === "GET" && path === "/api/report") return json(await studentReport(db, user.id));
  if (method === "GET" && path === "/api/profile") {
    const profile = await profileFor(db, user.id);
    const recommendations = profile ? await recommend(db, user.id, profile) : [];
    return json({ profile, recommendations, checkAvailable: await checkAvailable(db, user.id, now) });
  }
  if (method === "POST" && path === "/api/profile") {
    const profile = parseProfile(await readJson(request));
    if (!profile) return json({ error: "bad_request" }, 400);
    await saveProfile(db, user.id, profile, now);
    return json({ ok: true });
  }
  if (method === "POST" && path === "/api/onboarding/check") {
    const body = await readJson<{ track: string }>(request);
    const track = body?.track;
    if (track !== "main" && track !== "advanced" && track !== "both") return json({ error: "bad_request" }, 400);
    const result = await startCheck(db, user.id, track, now);
    return isServiceError(result) ? fail(result) : json(result);
  }

  if (method === "GET" && path === "/api/tree") return json({ chapters: await topicTree(db, user.id) });

  if (method === "POST" && path === "/api/custom/start") {
    const body = await readJson<{ picks: unknown; count: unknown; level: unknown }>(request);
    const picks = chosenPicks(body?.picks);
    const count = body?.count;
    const level = body?.level ?? null;
    if (!picks || typeof count !== "number" || !Number.isFinite(count) || (level !== null && !(typeof level === "number" && Number.isInteger(level)))) {
      return json({ error: "bad_request" }, 400);
    }
    const result = await customTest(db, user.id, plan, { picks, count, level, sources: chosenSources(body) }, now);
    return isServiceError(result) ? fail(result) : json(result);
  }

  if (method === "GET" && path === "/api/review") {
    const attemptId = url.searchParams.get("attempt") ?? "";
    const review = await reviewAttempt(db, user.id, attemptId);
    return isServiceError(review) ? fail(review) : json({ ...review, ai: await aiState(db, user.id, plan, attemptId, now) });
  }

  if (method === "POST" && path === "/api/ai/doubt") {
    const body = await readJson<{ attemptId: string; questionId: string; question: string }>(request);
    if (!body || typeof body.attemptId !== "string" || typeof body.questionId !== "string" || typeof body.question !== "string") {
      return json({ error: "bad_request" }, 400);
    }
    const result = await askDoubt(db, workersAi(env.AI), user.id, plan, body, now);
    return isServiceError(result) ? fail(result) : json(result);
  }

  if (method === "POST" && path === "/api/ai/analysis") {
    const body = await readJson<{ attemptId: string }>(request);
    if (!body || typeof body.attemptId !== "string") return json({ error: "bad_request" }, 400);
    const result = await analyseAttempt(db, workersAi(env.AI), user.id, plan, body.attemptId, now);
    return isServiceError(result) ? fail(result) : json(result);
  }

  if (method === "GET" && path === "/api/ladder") return json({ ...LADDER, tracks: await ladderState(db, user.id) });

  if (method === "POST" && path === "/api/ladder/start") {
    const body = await readJson<{ exam: string; rung: number }>(request);
    const exam = body?.exam;
    const rung = body?.rung;
    if ((exam !== "main" && exam !== "advanced") || typeof rung !== "number" || !Number.isInteger(rung) || rung < 1 || rung > LADDER.rungs) {
      return json({ error: "bad_request" }, 400);
    }
    const result = await startLadder(db, user.id, plan, { exam, rung, sources: chosenSources(body) }, now);
    return isServiceError(result) ? fail(result) : json(result);
  }

  if (method === "POST" && path === "/api/practice/start") {
    const body = await readJson<{ chapter: string; level: number; count: number }>(request);
    if (!body || typeof body.chapter !== "string" || typeof body.level !== "number" || typeof body.count !== "number") {
      return json({ error: "bad_request" }, 400);
    }
    const progress = await progressFor(db, user.id);
    const levels = (await chapterLevels(db)).find((c) => c.chapter === body.chapter)?.levels;
    const unlocked = unlockedLevels(progress.find((p) => p.chapter === body.chapter)?.levels ?? {}, levels);
    if (body.level > unlocked) return json({ error: "level_locked" }, 403);
    const result = await startPractice(db, await poolFor(db, body.chapter, body.level, chosenSources(body)), user.id, plan, body, today, Math.random, undefined, now);
    return isServiceError(result) ? fail(result) : json(result);
  }

  if (method === "POST" && path === "/api/attempts/answer") {
    const body = await readJson<{ attemptId: string; questionId: string; selected: string | null }>(request);
    if (!body || typeof body.attemptId !== "string" || (body.selected !== null && typeof body.selected !== "string")) {
      return json({ error: "bad_request" }, 400);
    }
    const result = await answerQuestion(db, await attemptQuestions(db, body.attemptId), user.id, body);
    return isServiceError(result) ? fail(result) : json(result);
  }

  // Apps (ChatGPT, Claude, ...) the student has connected to read their results.
  if (method === "GET" && path === "/api/connections") {
    const grants = await env.OAUTH_PROVIDER.listUserGrants(user.id, { limit: 50 });
    const items = await Promise.all(
      grants.items.map(async (grant) => ({
        id: grant.id,
        name: (await env.OAUTH_PROVIDER.lookupClient(grant.clientId))?.clientName ?? "Connected app",
        createdAt: grant.createdAt,
      })),
    );
    return json({ mcpUrl: `${url.origin}/mcp`, connections: items });
  }
  if (method === "POST" && path === "/api/connections/revoke") {
    const body = await readJson<{ id: string }>(request);
    if (!body || typeof body.id !== "string") return json({ error: "bad_request" }, 400);
    await env.OAUTH_PROVIDER.revokeGrant(body.id, user.id);
    return json({ ok: true });
  }

  if (method === "POST" && path === "/api/mock/start") {
    const body = await readJson<{ exam: string }>(request);
    if (!body || !isExam(body.exam)) return json({ error: "bad_request" }, 400);
    const result = await startMock(db, await paperFor(db, body.exam, chosenSources(body)), user.id, plan, body.exam, now);
    return isServiceError(result) ? fail(result) : json(result);
  }

  if (method === "POST" && path === "/api/mock/submit") {
    const body = await readJson<{ attemptId: string }>(request);
    if (!body) return json({ error: "bad_request" }, 400);
    const result = await submitMock(db, await attemptQuestions(db, body.attemptId), user.id, body.attemptId, now);
    return isServiceError(result) ? fail(result) : json(result);
  }

  if (method === "POST" && path === "/api/billing/subscribe") {
    if (plan === "paid") return json({ error: "already_subscribed" }, 409);
    const created = await createRazorpaySubscription(env, user.id, fetcher);
    if (!created) return json({ error: "payment_unavailable" }, 502);
    await db.run(
      `INSERT INTO subscriptions (user_id, razorpay_subscription_id, status) VALUES (?, ?, 'created')
       ON CONFLICT (user_id) DO UPDATE SET razorpay_subscription_id = excluded.razorpay_subscription_id, status = 'created'`,
      [user.id, created.id],
    );
    return json({ checkoutUrl: created.shortUrl });
  }

  return json({ error: "not_found" }, 404);
};
