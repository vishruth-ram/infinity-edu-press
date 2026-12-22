export const SignInButtons = () => (
  <div className="flex flex-col items-center gap-3">
    <a className="rounded-full bg-night px-8 py-3.5 font-semibold text-white transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-4" href="/api/auth/google">
      Continue with Google
    </a>
    <p className="text-sm text-night/70">Email sign-in is coming soon.</p>
  </div>
);
