# Sticky landing nav, Topics menu, adaptive starting quiz

## Intent
Get students from the landing page to the test they want, and find their level without asking them to guess.

## Design
- Landing nav stays on screen. A Topics menu lists the five areas (chapter levels, build a test) plus mock and mixed tests. Each link goes through Google sign-in with `next`, so the student lands on that page. MathonGo's Test Series dropdown is the model.
- Onboarding: pick an exam, then 10 questions, two per area. The first is medium; right makes the second harder, wrong or "I don't know" makes it easier. Two right = strong, one = okay, none = needs work. It replaces the self-rating and the bank-based check.
- Questions come from openly licensed banks (MMLU and MATH, both MIT), never from our question bank.
- The signed-in app's menu is unchanged.

## Approaches
- Grade the quiz in the browser from a small static list (chosen: it only places students, so visible answers cost nothing).
- Grade on the server: hides answers, needs new routes and storage.

## Not used
OpenStax exercises: CC BY-NC-SA, and the app has a paid plan.
