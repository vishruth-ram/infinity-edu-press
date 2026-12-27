export type Question = {
  id: string;
  volume: string;
  chapter: string;
  level: number;
  type: "single" | "multiple" | "numerical" | "matching";
  text: string;
  options: string[] | null;
  answer: string;
  solution: string;
  flags: string[];
  source?: string; // where the bank says the question came from
  subtopic?: string; // the bank's own, very fine, sub-topic name
};

// What the student sees before answering. The answer and solution stay on the server.
// order: the order to show the options in (original indexes).
export type PublicQuestion = Omit<Question, "answer" | "solution"> & { order?: number[] };

export type Plan = "free" | "paid";
