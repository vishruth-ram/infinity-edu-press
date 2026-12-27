import type { ReactNode } from "react";
import { Link, NavLink } from "react-router";
import { ThemeToggle } from "./ThemeToggle";

const LINKS = [
  ["/", "Learn"],
  ["/ladder", "Ladder"],
  ["/mock", "Mock test"],
  ["/progress", "Progress"],
  ["/plans", "Plans"],
  ["/connect", "AI apps"],
] as const;

export const Shell = ({ paid, children }: { paid: boolean; children: ReactNode }) => (
  <div className="app">
    <header className="border-b-2 border-line">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
        <Link to="/" className="mr-auto font-display text-xl font-extrabold">
          <span className="text-brand">∞</span> Infinity Edupress
        </Link>
        <span className="rounded-full bg-accent-soft px-3 py-1 text-sm font-bold text-accent md:order-last">{paid ? "Paid" : "Free"}</span>
        <ThemeToggle className="hover:bg-soft md:order-last" />
        <nav aria-label="Main" className="flex w-full flex-wrap gap-1 md:w-auto">
          {LINKS.map(([to, label]) => (
            <NavLink key={to} to={to} end={to === "/"} className={({ isActive }) => `rounded-full px-3 py-1.5 text-sm font-bold whitespace-nowrap ${isActive ? "bg-soft text-ink" : "text-muted hover:text-ink"}`}>
              {label}
            </NavLink>
          ))}
        </nav>
      </div>
    </header>
    <main className="mx-auto max-w-5xl px-4 py-8">{children}</main>
  </div>
);
