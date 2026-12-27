import type { NodeState } from "./Path";

export type Rung = { level: number; state: NodeState };

const WORDS: Record<NodeState, string> = { done: "done", current: "next up", open: "open", locked: "locked" };

// One ladder, climbed from the bottom: level 1 sits lowest and the lines light up as you rise.
export const Rungs = ({ name, rungs, selected, onSelect }: { name: string; rungs: Rung[]; selected: number | null; onSelect: (level: number) => void }) => (
  <ol className="flex flex-col-reverse items-center">
    {rungs.map(({ level, state }, i) => {
      const off = state === "locked";
      return (
        <li key={level} className="flex flex-col items-center">
          <button
            type="button"
            aria-pressed={selected === level}
            aria-label={`${name}, level ${level}, ${WORDS[state]}`}
            onClick={() => onSelect(level)}
            className={`grid size-14 cursor-pointer place-items-center rounded-full border-4 text-lg font-extrabold transition-[scale,box-shadow] ${
              off ? "border-line bg-soft text-muted" : state === "done" ? "border-go bg-go text-white" : "border-brand bg-brand text-white"
            } ${selected === level ? "scale-110 shadow-[0_0_0_4px_var(--color-paper),0_0_0_7px_var(--color-brand),0_0_28px_var(--color-brand)]" : ""}`}
          >
            {state === "done" ? "✓" : level}
          </button>
          {/* In a reversed column this sits under its own node, joining it to the level below. */}
          {i > 0 && <span aria-hidden="true" className={`h-7 w-1.5 ${off ? "bg-line" : "bg-brand"}`} />}
        </li>
      );
    })}
  </ol>
);
