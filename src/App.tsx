import { useEffect, useState } from "react";
import { Outlet, Route, Routes } from "react-router";
import { api } from "./lib/api";
import { Shell } from "./components/Shell";
import { Home } from "./pages/Home";
import { Learn } from "./pages/Learn";
import { Area } from "./pages/Area";
import { Chapter } from "./pages/Chapter";
import { Onboarding } from "./pages/Onboarding";
import { Practice } from "./pages/Practice";
import { Mock } from "./pages/Mock";
import { Plans } from "./pages/Plans";
import { Connect } from "./pages/Connect";
import { Ladder } from "./pages/Ladder";
import { Progress } from "./pages/Progress";
import { Review } from "./pages/Review";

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

  const refresh = () => api<Me>("/api/me").then(setMe);

  return (
    <Routes>
      {/* One thing at a time, without the menu. */}
      <Route path="/start" element={<Onboarding />} />
      <Route path="/practice/:chapter/:level" element={<Practice me={me} onUsed={refresh} />} />
      <Route element={<Shell paid={me.plan === "paid"}><Outlet /></Shell>}>
        <Route path="/" element={<Learn me={me} />} />
        <Route path="/area/:area" element={<Area me={me} />} />
        <Route path="/chapter/:chapter" element={<Chapter me={me} />} />
        <Route path="/ladder" element={<Ladder />} />
        <Route path="/mock" element={<Mock />} />
        <Route path="/review/:attempt" element={<Review />} />
        <Route path="/progress" element={<Progress />} />
        <Route path="/connect" element={<Connect />} />
        <Route path="/plans" element={<Plans plan={me.plan} />} />
      </Route>
    </Routes>
  );
};
