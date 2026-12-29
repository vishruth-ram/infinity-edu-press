import { AREAS } from "../../shared/topics";

type TestLink = [label: string, path: string];

// The server sends the student to `next` after Google sign-in.
export const signInTo = (path: string) => `/api/auth/google?next=${encodeURIComponent(path)}`;

export const TOPICS = AREAS.filter((area) => area.id !== "more").map(({ id, title }) => ({
  id,
  title,
  tests: [["Chapter levels", `/area/${id}`], ["Build a test", `/?area=${id}`]] satisfies TestLink[],
}));

export const OTHER_TESTS: TestLink[] = [["Mock test", "/mock"], ["Mixed tests", "/ladder"]];
