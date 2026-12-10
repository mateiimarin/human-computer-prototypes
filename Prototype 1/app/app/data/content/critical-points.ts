import type { TaskContent } from "../types";

/**
 * What both study exercises share: the same three-step breakdown and the same method, so variants A and B differ
 * only in the function (and so in the answer), not in method or difficulty. Short on purpose: a participant should
 * be done in a few minutes.
 */
export const secondDerivativeTest: string[] = [];

export const classificationSteps: TaskContent["steps"] = [
  {
    label: "Derivative",
    scaffold: "Compute $f'(x)$.",
    placeholder: "Differentiate f…",
  },
  {
    label: "Critical point",
    scaffold: "Set $f'(x)=0$ and solve for $x$.",
    placeholder: "Set the derivative to zero and solve…",
  },
  {
    label: "Minimum or maximum",
    scaffold: "Compute $f''(x)$, decide minimum or maximum, and find the value of $f$ there.",
    placeholder: "Use the second derivative and write down the value…",
  },
];
