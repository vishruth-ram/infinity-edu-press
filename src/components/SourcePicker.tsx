import { useEffect, useState } from "react";
import { api } from "../lib/api";

const STORE = "chosen-sources";
type Source = { group: string; questions: number };

// The student's chosen sources, remembered on this device. None chosen means all of them.
export const useSources = (): [string[], (next: string[]) => void] => {
  const [chosen, setChosen] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(STORE) ?? "[]") as string[];
    } catch {
      return [];
    }
  });
  const save = (next: string[]) => {
    setChosen(next);
    try {
      localStorage.setItem(STORE, JSON.stringify(next));
    } catch {
      // Storage can be blocked; the choice then lasts until the page closes.
    }
  };
  return [chosen, save];
};

export const SourcePicker = ({ chosen, onChange }: { chosen: string[]; onChange: (next: string[]) => void }) => {
  const [sources, setSources] = useState<Source[]>([]);

  useEffect(() => {
    api<{ sources: Source[] }>("/api/sources")
      .then((r) => setSources(r.sources))
      .catch(() => setSources([]));
  }, []);

  if (sources.length === 0) return null;
  const toggle = (group: string) => onChange(chosen.includes(group) ? chosen.filter((g) => g !== group) : [...chosen, group]);
  const chip = (on: boolean) => `cursor-pointer rounded-full border-2 px-3 py-1 text-sm font-semibold ${on ? "border-brand bg-accent-soft text-accent" : "border-line"}`;

  return (
    <fieldset className="my-3">
      <legend className="mb-2 text-sm text-muted">Question sources (pick one or more)</legend>
      <div className="flex flex-wrap gap-2">
        <button type="button" aria-pressed={chosen.length === 0} onClick={() => onChange([])} className={chip(chosen.length === 0)}>
          All sources
        </button>
        {sources.map(({ group, questions }) => (
          <button key={group} type="button" aria-pressed={chosen.includes(group)} onClick={() => toggle(group)} className={chip(chosen.includes(group))}>
            {group} · {questions.toLocaleString("en-IN")}
          </button>
        ))}
      </div>
    </fieldset>
  );
};
