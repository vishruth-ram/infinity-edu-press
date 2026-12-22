const LINKS = [["Try it", "#try"], ["Levels", "#levels"], ["Plans", "#plans"], ["FAQ", "#faq"]];

export const Nav = () => (
  <header className="relative z-30 flex items-center justify-between gap-3 px-5 py-4 sm:px-8">
    <a href="#top" className="font-script text-lg whitespace-nowrap sm:text-2xl">Infinity Edupress</a>
    <nav aria-label="Page sections" className="flex items-center gap-1 rounded-xl text-sm text-white sm:bg-ink sm:p-1.5">
      {LINKS.map(([label, href]) => (
        <a key={href} href={href} className="hidden rounded-lg px-3 py-1.5 hover:bg-white/15 sm:block">{label}</a>
      ))}
      <a href="/api/auth/google" className="rounded-lg bg-ink px-3 py-1.5 font-semibold text-white sm:bg-white sm:text-ink sm:hover:bg-lime">Get started</a>
    </nav>
  </header>
);
