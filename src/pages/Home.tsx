import { SignInButtons } from "../components/landing/SignInButtons";
import { DemoQuestion } from "../components/landing/DemoQuestion";
import { LevelLadder } from "../components/landing/LevelLadder";
import { SessionSlider } from "../components/landing/SessionSlider";
import { PlanCompare } from "../components/landing/PlanCompare";
import { Faq } from "../components/landing/Faq";

export const Home = () => (
  <main className="mx-auto flex max-w-3xl flex-col gap-6 p-4 pb-16">
    <header className="flex flex-col items-center gap-4 py-10 text-center">
      <h1 className="text-4xl font-bold text-indigo-700">∞ JEE Maths</h1>
      <p className="max-w-md text-slate-600">Test your knowledge on JEE-level maths. Pick a chapter, climb the levels, and take timed mock exams.</p>
      <SignInButtons />
    </header>
    <DemoQuestion />
    <LevelLadder />
    <SessionSlider />
    <PlanCompare />
    <Faq />
    <footer className="flex flex-col items-center gap-3 pt-4 text-center">
      <p className="text-slate-600">Ready to start?</p>
      <SignInButtons />
    </footer>
  </main>
);
