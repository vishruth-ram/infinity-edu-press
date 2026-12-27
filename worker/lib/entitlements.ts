export type Plan = "free" | "paid";

export const FREE_DAILY_QUESTION_LIMIT = 20;
export const FREE_MAX_LEVEL = 2;
export const FREE_MOCKS_PER_MONTH = 1;
export const MAX_QUESTIONS_PER_SESSION = 50;
// Questions to the built-in AI, per calendar month.
export const AI_LIMITS = { free: { doubts: 10, analyses: 2 }, paid: { doubts: 150, analyses: 20 } };

// Returns the calendar day in India time (IST, UTC+05:30) as YYYY-MM-DD.
// Daily limits reset at IST midnight.
export const istDay = (now: Date): string =>
  new Date(now.getTime() + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10);

export const istMonth = (now: Date): string => istDay(now).slice(0, 7);

export const questionsLeftToday = (plan: Plan, usedToday: number): number =>
  plan === "paid" ? Number.POSITIVE_INFINITY : Math.max(0, FREE_DAILY_QUESTION_LIMIT - usedToday);

export const canAccessLevel = (plan: Plan, level: number): boolean =>
  plan === "paid" || level <= FREE_MAX_LEVEL;

export const canStartMock = (plan: Plan, mocksThisMonth: number): boolean =>
  plan === "paid" || mocksThisMonth < FREE_MOCKS_PER_MONTH;

export const clampSessionSize = (requested: number): number =>
  Math.min(MAX_QUESTIONS_PER_SESSION, Math.max(1, Math.floor(requested)));
