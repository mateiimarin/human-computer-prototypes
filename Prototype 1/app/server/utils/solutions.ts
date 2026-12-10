/**
 * Worked solutions for the study exercises. Server-only: they are given to the AI so it can judge a student's work
 * accurately, and never sent to the browser.
 */
export const solutions: Record<string, string> = {
  "saddle-a": `f(x) = x^2 - 6x + 5. Find the minimum: where and its value.
Step 1 (derivative): f'(x) = 2x - 6.
Step 2 (critical point): f'(x) = 0 gives 2x = 6, so x = 3. Exactly one critical point.
Step 3 (minimum or maximum): f''(x) = 2 > 0, so x = 3 is a minimum. f(3) = 9 - 18 + 5 = -4.
Answer: the minimum is at x = 3 with value -4.
Typical mistakes: sign errors when solving 2x - 6 = 0 (x = -3); forgetting the value f(3); plugging x into f' instead of f for the value; mixing up minimum and maximum.`,
  "saddle-b": `f(x) = x^2 - 4x + 1. Find the minimum: where and its value.
Step 1 (derivative): f'(x) = 2x - 4.
Step 2 (critical point): f'(x) = 0 gives 2x = 4, so x = 2. Exactly one critical point.
Step 3 (minimum or maximum): f''(x) = 2 > 0, so x = 2 is a minimum. f(2) = 4 - 8 + 1 = -3.
Answer: the minimum is at x = 2 with value -3.
Typical mistakes: sign errors when solving 2x - 4 = 0 (x = -2); forgetting the value f(2); plugging x into f' instead of f for the value; mixing up minimum and maximum.`,
};
