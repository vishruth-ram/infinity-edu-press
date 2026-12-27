# Learning path redesign

## Intent
The signed-in app should look and feel like the Brilliant-style references: a learning path of
big round nodes, a focused lesson screen with a progress bar, light and dark themes, nothing
covering content. A new student is shown what to work on first.

## Goals
- Tree: area → chapter → subtopic explanations, and the chapter's levels.
- Onboarding: exam, confidence per area, a 10-question check, then 3 recommended chapters with reasons.
- Explanations for every chapter: what it is, why it works, key formulas.
- Every signed-in screen restyled, in both themes.

## Non-goals
- Per-subtopic levels or scores (questions are not tagged by subtopic).
- Changing marking, plans, payments, sync, or the public landing page's content.
- Copying the references' artwork or mascot; icons are our own.

## Approaches
1. **Subtopics as explanations, levels stay per chapter** (chosen): works with today's data.
2. Levels and scores per subtopic: better weak-spot detection, but needs all questions labelled,
   and automatic labelling makes mistakes. Can be added later.

## Decisions
- The ladder belongs to a topic: clicking a topic opens a tree with one ladder of levels per chapter
  (owner, during the build). The mixed-chapter tests move under "Mock test".
- Areas come from the chapter name (a keyword list in code); anything unmatched goes to "More topics".
- Explanations are written into the code, matched to chapters by the same keywords. A chapter with
  no match shows no explanation rather than a wrong one.
- The quick check is marked on the server, does not use the daily free questions, and is limited
  to once a day so it cannot be used to draw unlimited free questions.
- The student's exam and confidence are stored in D1 (`profiles`). Recommendations are computed
  on each visit from the profile and every finished answer, so they move as the student practises.
- Onboarding can be skipped and retaken.
- "No overlays": no floating bubbles, sticky bottom sheets or modals.
