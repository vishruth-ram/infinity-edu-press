import { Maths } from "../lib/maths";

export type PublicQuestion = {
  id: string;
  type: "single" | "multiple" | "numerical" | "matching";
  text: string;
  options: string[] | null;
  order?: number[]; // the order to show the options in
};

type Props = {
  question: PublicQuestion;
  value: string | null;
  onChange: (value: string | null) => void;
  disabled?: boolean;
};

const letter = (index: number) => String.fromCharCode(65 + index);

// Choices are sent as letters ("B", or "A,C" when several are correct); numbers as typed.
export const AnswerInput = ({ question, value, onChange, disabled }: Props) => {
  if (question.type === "numerical") {
    return (
      <input
        type="text"
        inputMode="text" // the number keypad on phones has no minus key
        autoComplete="off"
        value={value ?? ""}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value.trim() === "" ? null : e.target.value)}
        placeholder="Type your answer"
        aria-label="Your answer"
        className="w-full max-w-xs rounded border border-line bg-surface px-3 py-2"
      />
    );
  }

  const multiple = question.type === "multiple";
  const chosen = value ? value.split(",") : [];
  const toggle = (key: string) => {
    if (!multiple) return onChange(key);
    const next = chosen.includes(key) ? chosen.filter((k) => k !== key) : [...chosen, key].sort();
    onChange(next.length ? next.join(",") : null);
  };

  return (
    <fieldset className="space-y-2" disabled={disabled}>
      {multiple && <legend className="mb-1 text-sm text-muted">One or more answers are correct.</legend>}
      {(question.order ?? (question.options ?? []).map((_, i) => i)).map((original, position) => {
        const key = letter(original); // what is sent and marked
        const checked = chosen.includes(key);
        return (
          <label key={key} className={`flex items-center gap-3 rounded border px-3 py-2 ${checked ? "border-accent bg-accent-soft" : "border-line"}`}>
            <input type={multiple ? "checkbox" : "radio"} name={question.id} checked={checked} onChange={() => toggle(key)} />
            <span className="font-semibold">{letter(position)}</span>
            <span className="min-w-0 overflow-x-auto">
              <Maths text={question.options![original]} />
            </span>
          </label>
        );
      })}
    </fieldset>
  );
};
