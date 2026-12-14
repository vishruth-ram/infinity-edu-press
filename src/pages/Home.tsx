import { useState } from "react";

export const Home = () => {
  const [notice, setNotice] = useState<string | null>(null);

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-6 p-6 text-center">
      <h1 className="text-3xl font-bold text-indigo-700">∞ JEE Maths</h1>
      <p className="text-slate-600">Practise JEE-level maths by chapter, level by level, and test yourself with mock exams.</p>
      <a className="w-full rounded-lg bg-indigo-600 px-4 py-3 font-semibold text-white" href="/api/auth/google">Continue with Google</a>
      <button
        className="w-full rounded-lg border border-slate-300 px-4 py-3 text-slate-500"
        onClick={() => setNotice("Email sign-in is coming soon. Please use Google for now.")}
      >
        Continue with email (coming soon)
      </button>
      {notice && <p role="status" className="text-sm text-slate-600">{notice}</p>}
    </main>
  );
};
