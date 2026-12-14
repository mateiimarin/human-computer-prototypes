# Implementation notes

## Intent

A prototype of the core loop (attempt → targeted help → review → explain and revise → reflect). Tutor replies, hints,
reviews and "Explain it back" feedback come from Claude; the exercises, hint gating and attribution are local. Every visible
control does something; nothing claims to be real analysis. Sources:
`../PROTOTYPE_ARCHITECTURE.md` (flows F1–F7, rules G01–G42) and `../design-system/attempt-first/MASTER.md`.
Scope was cut back for reviewers on 20 October 2026; see `SIMPLIFICATION.md`.

## Routes

| Route | Layout | Purpose |
| --- | --- | --- |
| `/` | default | Exercises list |
| `/task/[id]` | default | The exercise, entry to a session |
| `/task/[id]/setup` `/work` `/review` `/reflect` | session | The journey; the header shows progress and the current assistance |

`middleware/task-journey.global.ts` makes sure an exercise and its session exist before the journey routes render (review
and reflect redirect to work until something has been submitted). Unknown exercises redirect to `/`.

## State

- `useApp()` holds `sessions` (one per exercise) and the selected review `scenario` in memory. Nothing is stored, so a
  refresh resets everything. The exercise list and the starting defaults are static (`data/exercises.ts`).
- Assistance is one number, `session.budget` (0–5 hints).
- `domain/session.ts` is pure and unit-tested. It owns hint charging and gating, policy changes (a change never replenishes
  consumption), review snapshots (immutable copies; stale detection), the prepared review script, tutor replies and the
  contribution list. Components render this state, they don't re-implement it.
- A session is created when an exercise's set-up opens and moves through `setup → work → review → reflect → done`.
  *Finish* sets `done` and keeps the session, so the exercise can be viewed or reopened. *Start over* deletes it.

## AI (Milestone 4)

- `server/api/ai/{tutor,hint,review}.post.ts` call Claude Haiku 5.5 (`server/utils/claude.ts`, structured JSON output)
  with the exercise, the student's steps and the recent chat. On failure they answer `{ error }` with a readable reason
  (no key, invalid key, rate limit, timeout, refusal). `composables/useAi.ts` returns `{ data }` or `{ error }`; there
  is no fallback to prepared replies.
- Chat: a failed reply takes the student's message back out of the chat, puts typed text back in the box and shows the
  error. Hint *gating* stays local (`requestHint` checks, `deliverHint` charges the hint once the AI's text arrived),
  so a failed hint costs nothing. Answers to the unlock questions are never sent to the AI.
- A review starts as `pending`; the review screen waits for `applyAiReview` or `failReview`. A failed review shows the
  error with "Try again", and is discarded when the student leaves it (`discardFailedReview`), so the same attempt can
  be submitted again. The AI's problem lives on the review (`review.gap`, `review.supported`).
- `server/api/ai/explain-back.post.ts` reads the "Explain it back" explanation against the exercise and the final attempt
  (`markExplainedBack` keeps the result on the session). `server/utils/solutions.ts` has a worked solution per exercise;
  it is given to the model only, through `describeTask`, and never sent to the browser.
- Work-page layout features a collapsible exercise prompt above a single unified Notion-style solution sheet (`SolutionSheet.vue`)
  with editable step headings, inline/display KaTeX math, code blocks, and `/` slash commands that sync into `session.blocks`,
  paired with a 3-tab right sidebar (**Tutor**, **Timeline**, **Notes**) and "% done by me" (`shareByYou`) in the header.

## Content

`data/content/*.ts` is one file per exercise: statement, steps and scaffold prompts, five hints, gate questions, tutor keyword
replies and fallbacks, three sample attempts (gap / repeated gap / clear), and the review gap with its "points to revisit"
phrasing. Adding an exercise means adding a file, registering it in `content/index.ts` and listing it in `data/exercises.ts`.
Feedback never refers to help that wasn't shown: the contribution list is derived from the session.

## Design language

Paper, ink, sunshine, lavender for guidance, green for the student's own contribution; a rounded display face (Bricolage
Grotesque) over Inter; pill controls. Cards are reserved for the writing sheet and a few focused panels. Origin colours stay
paired with text labels, so colour is never the only signal.

Motion: `motion-v` for entrances (`Reveal`), the journey-header pill, the tutor rail and step swaps; CSS transitions for hover,
disclosure and route changes. The assistance pause is a ring driven by wall-clock time. Reduced motion follows the OS setting.

## Known edges

- Seven scripted exercises across two courses exist (Data Structures & Algorithms, Discrete Mathematics).
- `ui/` still contains shadcn components the screens no longer use (questionnaire, calendar, sidebar, …). They are inert.
