export type Question = {
  id: string;
  volume: string;
  chapter: string;
  level: number;
  text: string;
  options: string[] | null;
  answer: string;
  solution: string;
  flags: string[];
};

// What the student sees before answering. The answer and solution stay on the server.
export type PublicQuestion = Omit<Question, "answer" | "solution">;

export type Plan = "free" | "paid";
