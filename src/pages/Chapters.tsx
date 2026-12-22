import { useEffect, useState } from "react";
import { Link } from "react-router";
import { api } from "../lib/api";
import type { Me } from "../App";

type ChapterInfo = { chapter: string; levels: number[]; unlockedLevels: number };

export const Chapters = ({ me }: { me: Me }) => {
  const [chapters, setChapters] = useState<ChapterInfo[] | null>(null);

  useEffect(() => {
    api<{ chapters: ChapterInfo[] }>("/api/chapters").then((r) => setChapters(r.chapters));
  }, []);

  return (
    <section>
      <h2 className="mb-2 text-2xl font-semibold">Chapters</h2>
      <p className="mb-4 text-sm text-muted">
        {me.questionsLeftToday === null ? "Unlimited questions today." : `${me.questionsLeftToday} free questions left today.`}
      </p>
      {!chapters && <p>Loading chapters…</p>}
      {chapters?.length === 0 && <p className="rounded-lg bg-surface p-4 shadow-sm">Questions are on the way.</p>}
      <ul className="space-y-3">
        {chapters?.map((c) => (
          <li key={c.chapter} className="rounded-lg bg-surface p-4 shadow-sm">
            <h3 className="font-semibold">{c.chapter}</h3>
            <div className="mt-2 flex flex-wrap gap-2">
              {c.levels.map((level) => {
                const unlocked = level <= c.unlockedLevels;
                return unlocked ? (
                  <Link key={level} to={`/practice/${encodeURIComponent(c.chapter)}/${level}`} className="rounded bg-indigo-600 px-3 py-1 text-sm text-white">
                    Level {level}
                  </Link>
                ) : (
                  <span key={level} className="rounded bg-soft px-3 py-1 text-sm text-muted">
                    Level {level} 🔒
                  </span>
                );
              })}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
};
