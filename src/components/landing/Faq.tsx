const ITEMS: [string, string][] = [
  ["Is it really free?", "Yes. Free gives you 20 questions a day and levels 1–2 in every chapter. Paid unlocks everything."],
  ["How is a mock test marked?", "+4 for a right answer, −1 for a wrong one, 0 if you skip. Same as JEE Main."],
  ["Can I use it on my phone?", "Yes. Open the site and use “Add to Home screen” to install it like an app."],
  ["Can ChatGPT or Claude see my test results?", "Only if you connect them yourself. The connection is read-only, it never shows answers for unfinished tests, and you can disconnect any time."],
];

export const Faq = () => (
  <section aria-labelledby="faq-heading" className="rounded-2xl bg-white p-5 shadow-sm">
    <h2 id="faq-heading" className="text-lg font-semibold">Quick answers 🙋</h2>
    <div className="mt-2 divide-y divide-slate-100">
      {ITEMS.map(([q, a]) => (
        <details key={q} className="py-2">
          <summary className="cursor-pointer font-medium">{q}</summary>
          <p className="mt-1 text-sm text-slate-600">{a}</p>
        </details>
      ))}
    </div>
  </section>
);
