import { useEffect, useRef, useState } from "react";
import { OTHER_TESTS, signInTo, TOPICS } from "../../lib/topics-menu";

const link = "rounded-lg px-2.5 py-1.5 font-semibold text-accent hover:bg-soft";

// A button and a panel. The panel hangs from the sticky header, so it fits on phones too.
export const TopicsMenu = () => {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  return (
    <div ref={root}>
      <button ref={button} type="button" aria-expanded={open} aria-controls="topics-menu" onClick={() => setOpen(!open)} className="cursor-pointer rounded-lg px-2 py-1.5 font-semibold whitespace-nowrap hover:bg-ink/10 sm:px-3 sm:hover:bg-white/15">
        Topics <span aria-hidden="true">▾</span>
      </button>
      {open && (
        <div id="topics-menu" className="absolute inset-x-3 top-full max-h-[calc(100dvh-6rem)] overflow-y-auto rounded-2xl border-2 border-edge bg-surface p-3 text-left text-sm text-ink shadow-xl sm:right-8 sm:left-auto sm:w-[26rem]">
          <ul>
            {TOPICS.map(({ id, title, tests }) => (
              <li key={id} className="flex flex-wrap items-center justify-between gap-x-3 border-b border-line py-1.5">
                <span className="font-extrabold">{title}</span>
                <span className="flex">
                  {tests.map(([label, path]) => (
                    <a key={path} href={signInTo(path)} aria-label={`${title}: ${label}`} className={link}>{label}</a>
                  ))}
                </span>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center justify-between gap-x-3 pt-1.5">
            <span className="font-extrabold">All topics</span>
            <span className="flex">
              {OTHER_TESTS.map(([label, path]) => (
                <a key={path} href={signInTo(path)} className={link}>{label}</a>
              ))}
            </span>
          </div>
          <p className="pt-2 text-xs text-muted">You'll sign in with Google, then land right there.</p>
        </div>
      )}
    </div>
  );
};
