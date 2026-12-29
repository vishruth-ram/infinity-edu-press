import { ThemeToggle } from "../ThemeToggle";
import { TopicsMenu } from "./TopicsMenu";

const LINKS = [["Try it", "#try"], ["Levels", "#levels"], ["Mocks", "#mocks"], ["Plans", "#plans"], ["FAQ", "#faq"]];

export const Nav = () => (
  <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-ink/10 bg-paper px-3 py-3 sm:gap-3 sm:px-8">
    <a href="#top" className="font-script text-base whitespace-nowrap sm:text-2xl">Infinity Edupress</a>
    <nav aria-label="Main" className="flex items-center gap-1 rounded-xl text-sm text-ink sm:bg-night sm:p-1.5 sm:text-white">
      <TopicsMenu />
      {LINKS.map(([label, href]) => (
        <a key={href} href={href} className="hidden rounded-lg px-3 py-1.5 hover:bg-white/15 lg:block">{label}</a>
      ))}
      <ThemeToggle className="hover:bg-ink/10 sm:hover:bg-white/15" />
      <a href="/api/auth/google" className="rounded-lg bg-lime px-2.5 py-1.5 font-semibold whitespace-nowrap text-night sm:bg-white sm:px-3 sm:hover:bg-lime">Get started</a>
    </nav>
  </header>
);
