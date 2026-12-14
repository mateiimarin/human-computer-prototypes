# Attempt First

A study workspace where students do the thinking and an AI tutor helps with the rest. The core loop is
**attempt → ask for targeted help → review → explain and revise → reflect on who thought it.**

Nuxt 4 · Vue 3 · TypeScript · Tailwind CSS v4 · shadcn/vue · motion-v for animation · KaTeX for maths.

The tutor, hints, review and "Explain it back" feedback are written by Claude through `server/api/ai/`; they need
`ANTHROPIC_API_KEY` (see the repository README). State lives in memory, so a refresh starts everything again. The user
study (A/B variants, tracking, welcome and end screens) is on the `user-study` branch.

## Run it

Node.js 22.12+ (verified with Node 24).

```sh
npm ci
npm run dev        # http://localhost:3000
```

```sh
npm run build && npm run preview   # production build
npm test                           # domain tests (Vitest)
npm run test:e2e                   # browser journeys (Playwright, uses system Chrome)
npm run typecheck
```

## What's in the app

One list and one journey. See [docs/SIMPLIFICATION.md](docs/SIMPLIFICATION.md) for what was removed and why.

| Screen | What it does |
| --- | --- |
| **Exercises** (`/`) | Course selector with exercises grouped by concept/chapter. Each row shows status (*Start*, *Continue*, or *View reflection*). |
| **Exercise** | The statement, and the button to start or continue. |
| **Set up** | Three questions, one page each (number of hints 0–5, starter question, how to begin), then a plan that summarizes the choices. |
| **Work** | Collapsible exercise prompt, one unified Notion-style solution sheet with editable step headings, inline/block KaTeX math, code blocks, and `/` commands, plus a 3-tab sidebar (**Tutor**, **Timeline**, **Notes**) and a way to change the number of hints (with a pause). |
| **Review** | A labelled wait, then the same sheet with feedback on each step, then explain and revise. |
| **Reflect** | Who thought it: counts, points to revisit, every contribution with a link back, and a way to correct a label. *Finish* returns to the list. |

The session menu (top right) has **Start over**, which removes the exercise's session after a confirmation. Nothing is stored: a refresh resets everything.

### Exercises

- **Data Structures & Algorithms**:
  - *Arrays*: **Why `find_max` is correct**, **Correctness of binary search**
  - *Dynamic programming*: **Climbing stairs recurrence**
  - *Sorting*: **The invariant of insertion sort**
- **Discrete Mathematics**:
  - *Induction*: **A recurrence proof**, **Divisibility by 3**
  - *Number theory*: **Irrationality of √2**

Each has full content (statement, steps, hints, gate questions, prepared tutor replies and sample attempts) in
`app/data/content/`. The worked solutions in `server/utils/solutions.ts` are server-only: the AI (Claude Haiku 5.5) uses
them to judge the student's work and never shows them. The tutor chat, the hints, the review and the "Explain it back"
feedback are all written by the AI.

## Structure

```
app/
  pages/          index (Exercises), task/[id]/{index,setup,work,review,reflect,explain}
  layouts/        default (logo only), session (journey header)
  components/     brand/, session/, shared/, ui/ (shadcn/vue)
  composables/    useApp (store), useSession, useAi, useAssistDialog
  domain/         session.ts: pure rules for hints, policy changes, review snapshots, attribution
  data/           types, exercises, content/ (one file per exercise)
  assets/css/     tokens.css (design tokens), tailwind-theme.css, main.css
```

See [docs/IMPLEMENTATION.md](docs/IMPLEMENTATION.md) for the design and state notes and [docs/QA.md](docs/QA.md) for verification.
