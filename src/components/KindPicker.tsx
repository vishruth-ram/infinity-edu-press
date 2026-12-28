import { useEffect, useState } from "react";
import type { Kind } from "../../shared/kinds";
import { api } from "../lib/api";

const STORE = "question-kind";
const KINDS: [Kind, string][] = [["practice", "Practice questions"], ["pyq", "PYQs"]];

// The student's choice, remembered on this device.
export const useKind = (): [Kind, (next: Kind) => void] => {
  const [kind, setKind] = useState<Kind>(() => {
    try {
      return localStorage.getItem(STORE) === "pyq" ? "pyq" : "practice";
    } catch {
      return "practice";
    }
  });
  const save = (next: Kind) => {
    setKind(next);
    try {
      localStorage.setItem(STORE, next);
    } catch {
      // Storage can be blocked; the choice then lasts until the page closes.
    }
  };
  return [kind, save];
};

export const KindPicker = ({ chosen, onChange }: { chosen: Kind; onChange: (next: Kind) => void }) => {
  const [hasPyqs, setHasPyqs] = useState<boolean | null>(null);

  useEffect(() => {
    api<{ pyq: boolean }>("/api/kinds")
      .then((r) => setHasPyqs(r.pyq))
      .catch(() => setHasPyqs(null));
  }, []);

  // A remembered choice of PYQs cannot stand while there are none.
  useEffect(() => {
    if (hasPyqs === false && chosen === "pyq") onChange("practice");
  }, [hasPyqs, chosen, onChange]);

  const chip = (on: boolean) => `cursor-pointer rounded-full border-2 px-3 py-1 text-sm font-semibold disabled:cursor-default disabled:opacity-50 ${on ? "border-brand bg-accent-soft text-accent" : "border-line"}`;

  return (
    <fieldset className="my-3">
      <legend className="mb-2 text-sm text-muted">Question type</legend>
      <div className="flex flex-wrap gap-2">
        {KINDS.map(([id, label]) => (
          <button key={id} type="button" aria-pressed={chosen === id} disabled={id === "pyq" && !hasPyqs} onClick={() => onChange(id)} className={chip(chosen === id)}>
            {label}
            {id === "pyq" && hasPyqs === false && " (coming soon)"}
          </button>
        ))}
      </div>
    </fieldset>
  );
};
