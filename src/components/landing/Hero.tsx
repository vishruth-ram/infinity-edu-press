import type { CSSProperties, PointerEvent } from "react";
import { LEVELS_PER_CHAPTER } from "../../../worker/lib/levels";
import { MAX_QUESTIONS_PER_SESSION } from "../../../worker/lib/entitlements";
import { CircleArt, ClockArt, IntegralArt, ParabolaArt, StairsArt } from "./CardArt";

const CARDS = [
  { caption: `${LEVELS_PER_CHAPTER} levels`, href: "#levels", Art: StairsArt, depth: 26, period: "3.4s" },
  { caption: "Timed mocks", href: "#faq", Art: ClockArt, depth: -20, period: "4.1s" },
  { caption: "Solutions", href: "#try", Art: ParabolaArt, depth: -30, period: "3.8s" },
  { caption: `Up to ${MAX_QUESTIONS_PER_SESSION}`, href: "#pick", Art: CircleArt, depth: 22, period: "3.1s" },
  { caption: "By chapter", href: "#try", Art: IntegralArt, depth: 14, period: "4.5s" },
];

// Cards drift towards the mouse, each by its own depth. Touch screens keep just the float.
const follow = (event: PointerEvent<HTMLElement>) => {
  if (event.pointerType !== "mouse") return;
  const box = event.currentTarget.getBoundingClientRect();
  event.currentTarget.style.setProperty("--mx", String((event.clientX - box.left) / box.width - 0.5));
  event.currentTarget.style.setProperty("--my", String((event.clientY - box.top) / box.height - 0.5));
};

const delay = (seconds: number) => ({ "--delay": `${seconds}s` }) as CSSProperties;

export const Hero = () => (
  <section onPointerMove={follow} className="relative px-5 py-44 text-center lg:py-40">
    <div className="relative z-20 mx-auto flex max-w-xl flex-col items-center gap-5">
      <p className="rise rounded-full border border-ink/15 bg-surface px-4 py-1.5 text-sm font-medium">For JEE Main and Advanced</p>
      <h1 className="rise font-display text-[2.75rem] leading-[0.98] font-extrabold tracking-tight text-balance sm:text-7xl" style={delay(0.1)}>
        Level up your JEE maths
      </h1>
      <p className="rise max-w-md text-lg text-ink/70 text-pretty" style={delay(0.2)}>
        Practise by chapter, unlock harder levels, sit timed mock tests, and see the solution once you answer.
      </p>
      <div className="rise flex flex-col items-center gap-3" style={delay(0.3)}>
        <a href="/api/auth/google" className="cta flex items-center gap-3 rounded-full border-2 border-night bg-lime text-night py-2 pr-2 pl-6 font-semibold shadow-[0_4px_0_var(--color-night)] focus-visible:outline-2 focus-visible:outline-offset-4">
          Start free with Google
          <span aria-hidden="true" className="cta-dot grid size-9 place-items-center rounded-full bg-night text-white">→</span>
        </a>
        <a href="#try" className="text-sm font-medium underline underline-offset-4">Try a question first</a>
      </div>
    </div>

    {CARDS.map(({ caption, href, Art, depth, period }, i) => (
      <div key={caption} className={`orbit orbit-${i + 1}`} style={{ "--depth": depth, "--delay": `${0.25 + i * 0.12}s`, "--period": period } as CSSProperties}>
        <div className="orbit-in">
          <div className="orbit-float">
            <a href={href} className="orbit-card">
              <Art />
              <span className="block pt-1.5 pb-0.5 text-xs font-semibold lg:text-sm">{caption}</span>
            </a>
          </div>
        </div>
      </div>
    ))}
  </section>
);
