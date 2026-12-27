import type { TestResult } from "../components/TimedTest";
import { api } from "./api";

// Sends a test's answers, then asks for it to be marked.
export const submitTest = async (attemptId: string, answers: Record<string, string | null>): Promise<TestResult> => {
  for (const [questionId, selected] of Object.entries(answers)) {
    await api("/api/attempts/answer", { body: { attemptId, questionId, selected } });
  }
  return api<TestResult>("/api/mock/submit", { body: { attemptId } });
};
