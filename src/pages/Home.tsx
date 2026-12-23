import "@fontsource-variable/bricolage-grotesque";
import "@fontsource/pacifico";
import { Nav } from "../components/landing/Nav";
import { Hero } from "../components/landing/Hero";
import { Reveal } from "../components/landing/Reveal";
import { DemoQuestion } from "../components/landing/DemoQuestion";
import { LevelLadder } from "../components/landing/LevelLadder";
import { SessionSlider } from "../components/landing/SessionSlider";
import { PlanCompare } from "../components/landing/PlanCompare";
import { HowItWorks } from "../components/landing/HowItWorks";
import { MockPapers } from "../components/landing/MockPapers";
import { Faq } from "../components/landing/Faq";
import { SyncSources } from "../components/landing/SyncSources";
import { SignInButtons } from "../components/landing/SignInButtons";

export const Home = () => (
  <div id="top" className="landing min-h-screen text-ink sm:p-4 lg:p-6">
    <div className="mx-auto max-w-6xl overflow-clip bg-paper sm:rounded-3xl">
      <Nav />
      <main>
        <Hero />
        <div className="flex flex-col gap-20 px-5 pt-10 pb-20 sm:px-10">
          <Reveal><HowItWorks /></Reveal>
          <Reveal><SyncSources /></Reveal>
          <Reveal><DemoQuestion /></Reveal>
          <Reveal><LevelLadder /></Reveal>
          <Reveal><SessionSlider /></Reveal>
          <Reveal><MockPapers /></Reveal>
          <Reveal><PlanCompare /></Reveal>
          <Reveal><Faq /></Reveal>
          <Reveal>
            <section aria-labelledby="start-heading" className="flex flex-col items-center gap-5 rounded-3xl border-2 border-night bg-lime text-night px-5 py-14 text-center">
              <h2 id="start-heading" className="font-display text-4xl font-extrabold tracking-tight sm:text-5xl">Your first level is waiting</h2>
              <SignInButtons />
            </section>
          </Reveal>
        </div>
      </main>
      <footer className="border-t border-ink/10 px-5 py-6 text-center text-sm text-ink/60">Infinity Edupress</footer>
    </div>
  </div>
);
