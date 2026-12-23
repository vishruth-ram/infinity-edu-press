import { useEffect, useState } from "react";
import { Link } from "react-router";
import { api } from "../lib/api";
import type { StudentReport } from "../../worker/services/progress";

export const Progress = () => {
  const [report, setReport] = useState<StudentReport | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    api<StudentReport>("/api/report").then(setReport).catch(() => setFailed(true));
  }, []);

  if (failed) return <p className="text-red-600 dark:text-red-400">Could not load your progress.</p>;
  if (!report) return <p>Loading…</p>;

  return (
    <section className="space-y-4">
      <h2 className="text-2xl font-semibold">My progress</h2>
      <div className="rounded-lg bg-surface p-4 shadow-sm">
        <p className="text-sm text-muted">Overall score</p>
        <p className="text-4xl font-bold text-accent">{report.accuracy === null ? "—" : `${report.accuracy}%`}</p>
        <p className="mt-1 text-sm text-muted">
          {report.correct} right out of {report.answered} answered · {report.testsTaken} tests finished
        </p>
      </div>
      <div className="rounded-lg bg-surface p-4 shadow-sm">
        <h3 className="font-semibold">Areas to improve</h3>
        {report.weak.length === 0 ? (
          <p className="mt-2 text-sm text-muted">
            {report.answered === 0 ? "Answer a few questions and your weak spots will show up here." : "No weak chapter yet. A chapter is listed once you score under 70% in at least 5 answers."}
          </p>
        ) : (
          <ul className="mt-2 space-y-2">
            {report.weak.map((c) => (
              <li key={c.chapter} className="flex flex-wrap items-center justify-between gap-2 rounded bg-soft px-3 py-2">
                <span>
                  {c.chapter} <span className="text-sm text-muted">· {c.accuracy}% of {c.answered}</span>
                </span>
                <Link to={`/practice/${encodeURIComponent(c.chapter)}/1`} className="text-sm font-semibold text-accent">Practise this →</Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
};
