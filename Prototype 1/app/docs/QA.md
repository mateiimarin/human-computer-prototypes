# Verification

## Automated

| Check | Command | Result at hand-off |
| --- | --- | --- |
| Domain rules (hint charging and gating, policy changes, snapshots, stale feedback, AI review handling, attribution, fixtures) | `npm test` | 33 tests pass |
| Types | `npm run typecheck` | No errors |
| Browser journeys (Playwright, system Chrome; the AI endpoints are mocked) | `npm run test:e2e` | 15 tests pass: exercise list and navigation; no study screens or variants; set-up questions and the scaffold conflict; full attempt → review → revise → reflect → finish → view and reopen; start over, leave and refresh reset; empty review; gated and bounded hints with the answer lock; more hints need a pause, fewer apply at once; help tied to a step; revision keeps the feedback and explanation; attribution correction; set-up choices as the starting state |
| Screens and overflow | `npm run qa:visual` (dev server running; set `BASE_URL`) | Writes desktop and phone screenshots to `docs/screenshots`; fails on horizontal overflow |

## Not covered

- No screen-reader or native-zoom audit; keyboard behaviour comes from reka-ui primitives and was only spot-checked.
- Preview panes that report `document.visibilityState = hidden` pause CSS transitions, so animations can look stalled
  there. Use a normal browser window to judge motion.
