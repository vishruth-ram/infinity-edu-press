import { useState, type FormEvent } from "react";
import { MAX_DOUBT_LENGTH, type AiMessage, type Usage } from "../../worker/services/ai";
import { api, type ApiError } from "../lib/api";
import { Maths } from "../lib/maths";
import { ErrorText } from "./ui";

export const AI_PROBLEMS: Record<string, string> = {
  ai_limit_reached: "You've used this month's AI questions.",
  ai_unavailable: "The AI is not answering right now. This one was not counted. Try again.",
};
export const AI_NOTE = "AI can be wrong. Trust the official solution if they differ.";

type Props = {
  attemptId: string;
  questionId: string;
  history?: AiMessage[];
  usage?: Usage["doubts"];
  onUsage?: (usage: Usage) => void;
};

// A doubt box under one solution.
export const AskDoubt = ({ attemptId, questionId, history = [], usage, onUsage }: Props) => {
  const [thread, setThread] = useState(history);
  const [text, setText] = useState("");
  const [left, setLeft] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const ask = async (event: FormEvent) => {
    event.preventDefault();
    const question = text.trim();
    if (!question || busy) return;
    setBusy(true);
    setError(null);
    try {
      const data = await api<{ answer: string; usage: Usage }>("/api/ai/doubt", { body: { attemptId, questionId, question } });
      setThread((t) => [...t, { questionId, question, answer: data.answer }]);
      setText("");
      setLeft(data.usage.doubts.limit - data.usage.doubts.used);
      onUsage?.(data.usage);
    } catch (e) {
      setError(AI_PROBLEMS[(e as ApiError).error] ?? "Could not send your doubt. Try again.");
    }
    setBusy(false);
  };

  const remaining = usage ? Math.max(0, usage.limit - usage.used) : left;

  return (
    <div className="mt-3 space-y-2 whitespace-normal">
      {thread.map((m, i) => (
        <div key={i} className="space-y-1">
          <p className="ml-auto w-fit max-w-full rounded-2xl bg-accent-soft px-3 py-2 font-semibold">{m.question}</p>
          <div className="overflow-x-auto rounded-2xl bg-soft px-3 py-2 whitespace-pre-line"><Maths text={m.answer} /></div>
        </div>
      ))}
      <form onSubmit={ask} className="flex flex-wrap gap-2">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={MAX_DOUBT_LENGTH}
          placeholder="Ask a doubt about this solution"
          aria-label="Your doubt"
          className="min-w-48 flex-1 rounded-2xl border-2 border-line bg-surface px-3 py-2"
        />
        <button type="submit" disabled={busy || !text.trim() || remaining === 0} className="btn btn-quiet">{busy ? "Thinking…" : "Ask AI"}</button>
      </form>
      <p className="text-xs text-muted">{remaining === null ? "" : `${remaining} doubts left this month. `}{AI_NOTE}</p>
      {error && <ErrorText>{error}</ErrorText>}
    </div>
  );
};
