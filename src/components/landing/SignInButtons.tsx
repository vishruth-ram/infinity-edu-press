import { useState } from "react";

export const SignInButtons = () => {
  const [notice, setNotice] = useState<string | null>(null);
  return (
    <div className="flex w-full max-w-sm flex-col gap-2">
      <a className="rounded-lg bg-indigo-600 px-4 py-3 text-center font-semibold text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600" href="/api/auth/google">
        Continue with Google
      </a>
      <button
        type="button"
        className="rounded-lg border border-slate-300 px-4 py-3 text-slate-600 hover:bg-slate-50"
        onClick={() => setNotice("Email sign-in is coming soon. Please use Google for now.")}
      >
        Continue with email (coming soon)
      </button>
      {notice && <p role="status" className="text-sm text-slate-600">{notice}</p>}
    </div>
  );
};
