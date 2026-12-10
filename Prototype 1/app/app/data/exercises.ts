import type { Defaults, Task } from "./types";

/**
 * The study exercises: one per A/B variant (see `lib/variants.ts`). Both ask the same thing, by the same method, at the
 * same difficulty; only the function differs, so the answer does too. Each one has hard-coded content in `content/`.
 */
export const tasks: Task[] = [
  { id: "saddle-a", course: "Calculus", title: "Find the minimum of a function", topic: "Derivatives" },
  { id: "saddle-b", course: "Calculus", title: "Find the minimum of a function", topic: "Derivatives" },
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
export const PAUSE_SECONDS = 20;
