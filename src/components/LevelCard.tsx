import { Link } from "react-router";
import { needsPaid, practicePath, type Chapter } from "../lib/curriculum";

// What can be done with the chosen rung. It sits in the page, under the ladder.
export const LevelCard = ({ chapter, plan, level }: { chapter: Chapter; plan: "free" | "paid"; level: number }) => (
  <div key={`${chapter.id}-${level}`} className="step-in card mx-auto w-full max-w-sm text-center">
    {needsPaid(plan, level) ? (
      <>
        <p className="font-bold">Level {level} is part of the Paid plan.</p>
        <Link to="/plans" className="btn btn-quiet mt-4 w-full">See plans</Link>
      </>
    ) : level > chapter.unlocked ? (
      <p className="font-bold">Pass the level below to open level {level}.</p>
    ) : (
      <Link to={practicePath(chapter.id, level)} className="btn btn-brand w-full">Start level {level}</Link>
    )}
  </div>
);
