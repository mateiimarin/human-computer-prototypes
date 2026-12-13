/**
 * Worked solutions for the exercises. Server-only: they are given to the AI so it can judge a student's work
 * accurately, and never sent to the browser.
 */
export const solutions: Record<string, string> = {
  t1: `Claim: T(n) = n^2 for all integers n >= 1, where T(1) = 1 and T(n) = T(n-1) + 2n - 1 for n >= 2.
Step 1 (base case): n = 1 is the smallest allowed value. T(1) = 1 = 1^2.
Step 2 (induction hypothesis): assume T(k) = k^2 for one fixed integer k >= 1. The assumption is about k, never about k+1.
Step 3 (induction step): by the recurrence, T(k+1) = T(k) + 2(k+1) - 1 = k^2 + 2k + 1 = (k+1)^2, using the hypothesis for T(k). So the claim holds for k+1, and by induction for every n >= 1.
Typical mistakes: stating the hypothesis for k+1 (the case still to be proved); expanding the recurrence without ever using the hypothesis; skipping the base case.`,
  t2: `Claim: n^3 - n is divisible by 3 for every integer n >= 1.
Step 1 (base case): n = 1 gives 1^3 - 1 = 0 = 3*0, a multiple of 3.
Step 2 (induction hypothesis): assume k^3 - k = 3m for some integer m and one fixed k >= 1.
Step 3 (induction step): (k+1)^3 - (k+1) = k^3 + 3k^2 + 3k + 1 - k - 1 = (k^3 - k) + 3k^2 + 3k = 3m + 3(k^2 + k) = 3(m + k^2 + k), a multiple of 3. By induction the claim holds for every n >= 1.
Typical mistakes: concluding from the 3k^2 term alone and ignoring the other terms; never using the hypothesis for k^3 - k; writing the hypothesis for k+1.`,
  t4: `Claim: find_max returns the largest element of any non-empty array a of length n.
Invariant: before the iteration for index i, m = max(a[0], ..., a[i-1]).
Step 1 (initialization): before the first iteration i = 1 and m = a[0], which is the maximum of a[0..0].
Step 2 (maintenance): assume the invariant before iteration i. If a[i] > m, the loop sets m = a[i], which is then the maximum of a[0..i]. Otherwise a[i] <= m, m stays, and m is still the maximum of a[0..i]. Both branches must be covered. Either way the invariant holds for i+1.
Step 3 (termination): the loop ends with i = n. The invariant gives m = max(a[0..n-1]), the largest element of the array, and that is returned.
Typical mistakes: "m only grows" without the branch where a[i] <= m; an invariant too weak to say m is the maximum of the prefix; not using the invariant at i = n.`,
  t5: `Claim: when insertion_sort finishes, the array a is sorted.
Invariant: before the iteration for index j, a[0..j-1] is sorted AND consists of exactly the original elements of a[0..j-1]. "Sorted" alone is too weak: it would allow different values.
Step 1 (initialization): for j = 1 the prefix is the single element a[0], which is sorted and is the original element.
Step 2 (maintenance): the inner loop shifts every element larger than key one place to the right, without losing or duplicating any, and then writes key into the gap. So a[0..j] is sorted and holds exactly the original elements of a[0..j]. Both parts of the invariant hold for j+1.
Step 3 (termination): the loop ends with j = n. The invariant covers a[0..n-1]: it is sorted and holds the original elements, so the whole array is sorted.
Typical mistakes: an invariant that only says "sorted"; not saying where the inner loop leaves key; concluding at termination without saying which positions the invariant covers.`,
};
