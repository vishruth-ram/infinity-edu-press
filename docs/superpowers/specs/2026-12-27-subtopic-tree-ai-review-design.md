# Sub-topic tree, test review and AI doubts

Status: approved by the owner on 2026-12-27.

## Intent
Students pick exactly the sub-topics they want to practise from a course-planner style tree,
take a test, get an analysis and review, and ask an AI about the solutions. AI use is limited
per month.

## Goals
- Tree: Mathematics → topic → chapter → sub-topic, coloured blue, orange, red and black, as in
  the owner's reference. It replaces the "All topics" cards on the home page.
- Tick sub-topics or whole chapters, choose a number of questions and a level, take a timed test.
- After any timed test: score, strong and weak sub-topics, and every question with its solution.
- Under each solution, a box to ask a doubt. An "AI analysis" button, used only on request.
- AI model: Workers AI `@cf/ibm-granite/granite-4.0-h-micro`.

## Non-goals
- Custom tests do not unlock levels. Ladders, mocks, plans and free question limits stay.
- The AI does not solve questions itself: it explains the stored official solution.

## Limits per month (India time)
| | Free | Paid |
|---|---|---|
| Doubts | 10 | 150 |
| Analyses | 2 | 20 |

A failed AI call is not counted. An analysis already made for a test is shown again for free.

## Approaches to sub-topics
The bank names a sub-topic on each question, but very finely (266 names among 365 Probability
questions).
1. **Group the names into about 5–8 per chapter with keyword rules in code** (chosen): free,
   predictable, easy to correct. Leftovers go under "Mixed".
2. Ask the owner to add group names in the bank: most accurate, much manual work.
3. Let the AI label every question during sync: no rules to write, but labels can be wrong
   and are hard to check.

## Decisions
- Grouping happens during the sync and is stored, so listing the tree reads few rows.
- Before the first sync with the new parser, each chapter can still be picked whole.
- A doubt is allowed only on a question whose solution the student has already been shown.

## Build order
Parser and sync, then API (tree, custom test, review), then AI and limits, then screens.
