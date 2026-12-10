# Attempt First

A study workspace where students do the thinking and an AI tutor helps with the rest. The core loop is
**attempt → ask for targeted help → review → explain and revise → reflect on who thought it.**

Nuxt 4 · Vue 3 · TypeScript · Tailwind CSS v4 · shadcn/vue · motion-v for animation · KaTeX for maths.

Set up for the Milestone 4 user study: a welcome screen, one exercise, and an end screen where the participant copies or
downloads their interaction data. See [docs/STUDY_DATA.md](docs/STUDY_DATA.md) for what is recorded. The tutor, hints
and review are written by Claude through `server/api/ai/`; state lives in the browser tab (`sessionStorage`).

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
| **Welcome** (`/`) | The user study: what it involves, how to complete it, what is recorded. *Start the study* opens the exercise. |
| **Exercise** | The statement, and the button to start or continue. |
| **Set up** | Three choices on one page (number of hints 0–5, starter question, how to begin) with a summary of what they mean. |
| **Work** | The exercise, one attempt sheet with three steps, a tutor that asks which step you mean and sends you back to it, gated hints, a way to change the number of hints (with a pause). |
| **Review** | A labelled wait, then the same sheet with feedback on each step, then explain and revise. |
| **Reflect** | Who thought it: counts, points to revisit, every contribution with a link back, and a way to correct a label. *Finish* ends the study. |
| **End** (`/done`) | Thanks, the participant code for the questionnaire, and the interaction data to copy or download (JSON). |

The app opens on the study's **welcome** screen (`/`) and ends on the **end** screen (`/done`), both in a separate white layout. The session menu (top right) has **End the study** for participants who stop early. A reload keeps the work (it is saved in the tab's `sessionStorage`); the facilitator resets the tab for the next participant from the welcome or end screen.

### Exercises

For the Milestone 4 user study each variant has exactly one exercise, of the same kind and difficulty and short on
purpose (a few minutes): differentiate a quadratic, find where the derivative is zero and say what the minimum is.
(The ids `saddle-a` and `saddle-b` are kept from the earlier two-variable problems.)

| Variant | Exercise id | Function | Answer |
| --- | --- | --- | --- |
| A | `saddle-a` | $f(x)=x^2-6x+5$ | minimum at $x=3$, value $-4$ |
| B | `saddle-b` | $f(x)=x^2-4x+1$ | minimum at $x=2$, value $-3$ |

Opening the other variant's exercise leads to this variant's one. The statement, the three-step breakdown (derivative,
critical point, minimum or maximum) and the reference hints are hard-coded in `app/data/content/`. The worked solutions in
`server/utils/solutions.ts` are server-only: the AI uses them to judge the student's work and never shows them. The tutor
chat, the hints, the review and the "Explain it back" feedback are all written by the AI.


## Structure

```
app/
  pages/          index (Exercises), task/[id]/{index,setup,work,review,reflect}
  layouts/        default (logo only), session (journey header)
  components/     brand/, session/, shared/, shell/ (⌘K), ui/ (shadcn/vue)
  composables/    useApp (store + persistence), useSession, useAssistDialog, useCommandMenu
  domain/         session.ts: pure rules for hints, policy changes, review snapshots, attribution
  data/           types, exercises, content/ (one file per exercise)
  assets/css/     tokens.css (design tokens), tailwind-theme.css, main.css
```

See [docs/IMPLEMENTATION.md](docs/IMPLEMENTATION.md) for the design and state notes and [docs/QA.md](docs/QA.md) for verification.
