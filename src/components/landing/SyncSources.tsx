const CARDS = [
  ["🔄", "Always fresh", "New and corrected questions arrive by themselves, through the day."],
  ["🎯", "Your pick", "Tick the question sources you like. Practice and tests use only those."],
  ["📈", "Know your gaps", "An overall score, and the chapters to work on next."],
];

export const SyncSources = () => (
  <section aria-labelledby="sync-heading" className="flex flex-col gap-6">
    <h2 id="sync-heading" className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
      Synced live, from your favourite sources
    </h2>
    <ul className="grid gap-4 sm:grid-cols-3">
      {CARDS.map(([icon, title, text]) => (
        <li key={title} className="rounded-2xl border border-ink/10 p-5">
          <span aria-hidden="true" className="text-2xl">{icon}</span>
          <h3 className="mt-2 font-display text-xl font-bold">{title}</h3>
          <p className="mt-1 text-sm text-ink/70">{text}</p>
        </li>
      ))}
    </ul>
  </section>
);
