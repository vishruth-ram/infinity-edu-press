import { Fragment, type ReactNode } from "react";

export type NodeState = "done" | "current" | "open" | "locked";
export type PathNode = { key: string; label: string; state: NodeState };

const WORDS: Record<NodeState, string> = { done: "done", current: "next up", open: "open", locked: "locked" };
const SWAY = ["-translate-x-12", "translate-x-0", "translate-x-12", "translate-x-0"];

// A raised disc, drawn flat: thickness underneath, face on top, mark in the middle.
const Disc = ({ state, selected }: { state: NodeState; selected: boolean }) => {
  const off = state === "locked";
  const face = off ? "var(--color-soft)" : "var(--color-brand)";
  const lip = off ? "var(--color-edge)" : "var(--color-brand-lip)";
  return (
    <svg viewBox="0 0 100 76" aria-hidden="true" className={selected ? "w-28 drop-shadow-[0_0_22px_var(--color-brand)]" : "w-24"}>
      {selected && <ellipse cx="50" cy="38" rx="48" ry="35" fill="none" stroke="var(--color-brand)" strokeWidth="3" />}
      <ellipse cx="50" cy="44" rx="39" ry="25" fill={lip} />
      <ellipse cx="50" cy="35" rx="39" ry="25" fill={face} />
      <ellipse cx="50" cy="35" rx="25" ry="15" fill="none" stroke="#fff" strokeOpacity={off ? 0.25 : 0.55} strokeWidth="5" />
      {state === "done" && <path d="M40 35l7 7 14-13" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />}
      {state === "current" && <ellipse cx="50" cy="35" rx="13" ry="8" fill="#fff" />}
      {off && <path d="M43 34h14v10H43zM46 34v-4a4 4 0 018 0v4" fill="none" stroke="var(--color-muted)" strokeWidth="3" />}
    </svg>
  );
};

// A winding column of steps. The chosen step's card opens in the flow, right under it.
export const Path = ({ nodes, selected, onSelect, children }: { nodes: PathNode[]; selected: string | null; onSelect: (key: string) => void; children: ReactNode }) => (
  <ol className="flex flex-col items-center gap-3 overflow-x-clip py-2">
    {nodes.map((node, i) => (
      <Fragment key={node.key}>
        <li className={SWAY[i % SWAY.length]}>
          <button type="button" aria-pressed={selected === node.key} onClick={() => onSelect(node.key)} className="flex w-44 cursor-pointer flex-col items-center rounded-2xl p-1">
            <Disc state={node.state} selected={selected === node.key} />
            <span className={`text-center text-sm font-bold ${node.state === "locked" ? "text-muted" : "text-ink"}`}>{node.label}</span>
            <span className="sr-only">, {WORDS[node.state]}</span>
          </button>
        </li>
        {selected === node.key && <li className="step-in card w-full max-w-sm text-center">{children}</li>}
      </Fragment>
    ))}
  </ol>
);
