import type { Defaults, Task } from "./types";

/**
 * The study exercises: one per A/B variant (see `lib/variants.ts`). Both ask the same thing, by the same method, at the
 * same difficulty; only the function differs, so the answer does too. Each one has hard-coded content in `content/`.
 */
export const tasks: Task[] = [
  { id: "saddle-a", course: "Multivariable Calculus", title: "Find and classify the critical points", topic: "Critical points" },
  { id: "saddle-b", course: "Multivariable Calculus", title: "Find and classify the critical points", topic: "Critical points" },
];

/** Where every new session starts. The student confirms or changes it in set-up. */
/** Most hints a student can choose. */
export const MAX_HINTS = 5;

export const defaults: Defaults = {
  budget: 3,
  start: "blank",
  starterGuidance: true,
};

/** Length of the pause before more help is granted. */
export const PAUSE_SECONDS = 5;

/** How long the student waits after one hint before the next one can be had. */
export const HINT_COOLDOWN_SECONDS = 20;
