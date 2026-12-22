const ITEMS: [string, string][] = [
  ["Is it really free?", "Yes. Free gives you 20 questions a day and levels 1–2 in every chapter. Paid unlocks everything."],
  ["How is a mock test marked?", "There are separate JEE Main and JEE Advanced mocks, each marked the way that exam marks. Skipped questions score 0."],
  ["Which exams and subjects are covered?", "Maths for JEE Main and JEE Advanced."],
  ["Do I get solutions?", "Yes. In practice you see the answer and a worked solution straight after you answer."],
  ["What happens if I don’t pass a level?", "Nothing is lost. Keep practising that level; your right and total answers for it keep adding up."],
  ["Can I use it on my phone?", "Yes. Open the site and use “Add to Home screen” to install it like an app."],
  ["Can ChatGPT or Claude see my test results?", "Only if you connect them yourself. The connection is read-only, it never shows answers for unfinished tests, and you can disconnect any time."],
];

export const Faq = () => (
  <section id="faq" aria-labelledby="faq-heading" className="mx-auto w-full max-w-2xl scroll-mt-14">
    <h2 id="faq-heading" className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">Quick answers</h2>
    <div className="mt-4 divide-y divide-ink/10">
      {ITEMS.map(([q, a]) => (
        <details key={q} className="faq py-4">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold [&::-webkit-details-marker]:hidden">{q}<span aria-hidden="true" className="faq-plus text-2xl leading-none transition-[rotate]">+</span></summary>
          <p className="mt-2 text-ink/70">{a}</p>
        </details>
      ))}
    </div>
  </section>
);
