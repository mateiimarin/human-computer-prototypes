import type { Defaults, Task } from "./types";

/** The exercises on offer, organized by course and concept/chapter. Each one has scripted content in `content/`. */
export const tasks: Task[] = [
  { id: "t4", course: "Data Structures & Algorithms", title: "Why find_max is correct", topic: "Arrays" },
  { id: "t7", course: "Data Structures & Algorithms", title: "Correctness of binary search", topic: "Arrays" },
  { id: "t6", course: "Data Structures & Algorithms", title: "Climbing stairs recurrence", topic: "Dynamic programming" },
  { id: "t5", course: "Data Structures & Algorithms", title: "The invariant of insertion sort", topic: "Sorting" },
  { id: "t1", course: "Discrete Mathematics", title: "A recurrence proof", topic: "Induction" },
  { id: "t2", course: "Discrete Mathematics", title: "Divisibility by 3", topic: "Induction" },
  { id: "t3", course: "Discrete Mathematics", title: "Irrationality of √2", topic: "Number theory" },
  { id: "t9", course: "Analysis", title: "A limit with sine", topic: "Limits" },
  { id: "t11", course: "Analysis", title: "A solution of cos x = x", topic: "Continuity" },
  { id: "t12", course: "Analysis", title: "Minimum or maximum of a parabola", topic: "Derivatives" },
  { id: "t8", course: "Analysis", title: "Minimum or maximum?", topic: "Derivatives" },
  { id: "t10", course: "Analysis", title: "Integrating x sin x", topic: "Integrals" },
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
