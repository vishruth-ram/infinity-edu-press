import { useEffect, useState } from "react";
import { Link, Route, Routes } from "react-router";
import { api } from "./lib/api";
import { ThemeToggle } from "./components/ThemeToggle";
import { Home } from "./pages/Home";
import { Chapters } from "./pages/Chapters";
import { Practice } from "./pages/Practice";
import { Mock } from "./pages/Mock";
import { Plans } from "./pages/Plans";
import { Connect } from "./pages/Connect";
import { Ladder } from "./pages/Ladder";
import { Progress } from "./pages/Progress";

export type Me = { user: { id: string; email: string; name: string | null }; plan: "free" | "paid"; questionsLeftToday: number | null };

export const App = () => {
  const [me, setMe] = useState<Me | null | undefined>(undefined);

  useEffect(() => {
    api<Me>("/api/me")
      .then(setMe)
      .catch(() => setMe(null));
  }, []);

  if (me === undefined) return <p className="p-6">Loading…</p>;
  if (me === null) return <Home />;

  return (
    <div className="mx-auto max-w-3xl p-4">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <Link to="/" className="text-xl font-bold text-accent">∞ Infinity Edupress</Link>
        <nav className="flex flex-wrap items-center gap-4 text-sm">
          <Link to="/">Chapters</Link>
          <Link to="/ladder">Ladder</Link>
          <Link to="/mock">Mock test</Link>
          <Link to="/progress">My progress</Link>
          <Link to="/plans">Plans</Link>
          <Link to="/connect">AI apps</Link>
          <span className="rounded bg-soft px-2 py-0.5">{me.plan === "paid" ? "Paid" : "Free"}</span>
          <ThemeToggle className="hover:bg-soft" />
        </nav>
      </header>
      <Routes>
        <Route path="/" element={<Chapters me={me} />} />
        <Route path="/practice/:chapter/:level" element={<Practice me={me} onUsed={() => api<Me>("/api/me").then(setMe)} />} />
        <Route path="/ladder" element={<Ladder />} />
        <Route path="/mock" element={<Mock />} />
        <Route path="/progress" element={<Progress />} />
        <Route path="/connect" element={<Connect />} />
        <Route path="/plans" element={<Plans plan={me.plan} />} />
      </Routes>
    </div>
  );
};
