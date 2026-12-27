import type { ReactNode } from "react";
import { Link } from "react-router";
import type { AreaId } from "../../shared/topics";

export const ProgressBar = ({ value, label, className = "" }: { value: number; label: string; className?: string }) => (
  <div role="progressbar" aria-label={label} aria-valuenow={Math.round(value * 100)} aria-valuemin={0} aria-valuemax={100} className={`h-3 overflow-hidden rounded-full bg-soft ${className}`}>
    <div className="h-full rounded-full bg-go transition-[width] duration-500" style={{ width: `${Math.min(1, Math.max(0, value)) * 100}%` }} />
  </div>
);

// A screen for one thing at a time: a way out, how far along, and the work. No menus.
export const Focus = ({ progress, close = "/", onClose, children }: { progress: number; close?: string; onClose?: () => void; children: ReactNode }) => (
  <div className="app">
    <div className="mx-auto flex min-h-dvh max-w-3xl flex-col px-4 py-4">
      <div className="mb-6 flex items-center gap-4">
        <Link to={close} onClick={onClose} aria-label="Close" className="grid size-10 shrink-0 place-items-center rounded-full text-2xl text-muted hover:bg-soft">
          ✕
        </Link>
        <ProgressBar value={progress} label="How far you are" className="flex-1" />
      </div>
      {children}
    </div>
  </div>
);

export const ErrorText = ({ children }: { children: ReactNode }) => (
  <p role="alert" className="font-semibold text-bad">{children}</p>
);

const TINTS: Record<AreaId, [string, string]> = {
  algebra: ["#8b4cf6", "#c9a9ff"],
  calculus: ["#2f6df6", "#9dbbff"],
  coordinate: ["#0fa3a3", "#8fe3da"],
  trigonometry: ["#f08c00", "#ffd08a"],
  vectors: ["#e0457b", "#ffb0cb"],
  more: ["#6b7280", "#c7cbd4"],
};

// A small drawing for each area.
export const AreaIcon = ({ area, className = "size-14" }: { area: AreaId; className?: string }) => {
  const [dark, light] = TINTS[area];
  const line = { fill: "none", stroke: dark, strokeWidth: 4, strokeLinecap: "round", strokeLinejoin: "round" } as const;
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" className={`shrink-0 ${className}`}>
      <rect x="6" y="10" width="52" height="50" rx="14" fill={dark} opacity="0.18" />
      <rect x="6" y="4" width="52" height="50" rx="14" fill={light} />
      {area === "algebra" && <path {...line} d="M18 18l18 22M36 18L18 40M42 22c6-6 10 2 0 10h9" />}
      {area === "calculus" && <path {...line} d="M42 14c-12-4-6 22-12 30-2 3-6 3-9 0M22 26h20" />}
      {area === "coordinate" && (
        <>
          <path {...line} d="M16 14v30h34" />
          <path {...line} d="M22 18c2 26 22 26 24 0" />
        </>
      )}
      {area === "trigonometry" && <path {...line} d="M14 43h36V17L14 43zm26 0c0-3 1-5 3-7" />}
      {area === "vectors" && <path {...line} d="M18 42L44 18m0 0H31m13 0v13M18 42h26M18 42V18" />}
      {area === "more" && <path {...line} d="M20 29h.5M32 29h.5M44 29h.5" />}
    </svg>
  );
};
