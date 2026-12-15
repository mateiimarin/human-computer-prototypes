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
  t3: `Claim: sqrt(2) is irrational.
Step 1 (assume the opposite): assume sqrt(2) = p/q for integers p, q with q != 0 and gcd(p, q) = 1 (lowest terms).
Step 2 (show both are even): squaring gives p^2 = 2q^2, so p^2 is even, hence p is even. Write p = 2k; then 4k^2 = 2q^2, so q^2 = 2k^2 is even, hence q is also even.
Step 3 (reach a contradiction): 2 divides both p and q, contradicting gcd(p, q) = 1. Thus sqrt(2) is irrational.
Typical mistakes: forgetting to assume p/q is in lowest terms (gcd(p, q) = 1); not justifying why q must also be even after substituting p = 2k.`,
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
  t6: `Claim: W(n), the number of distinct ways to climb n steps using 1- or 2-step moves, satisfies W(1) = 1, W(2) = 2 (or W(0) = 1, W(1) = 1), and W(k) = W(k-1) + W(k-2) for k >= 3, computable in O(n) time.
Step 1 (state & base cases): define W(k) as the number of distinct move sequences reaching step k. Give two valid base cases (e.g. W(1) = 1 and W(2) = 2, or W(0) = 1 and W(1) = 1).
Step 2 (recurrence relation): every valid sequence reaching step k ends with either a 1-step move (from k-1) or a 2-step move (from k-2). These two sets are disjoint and exhaustive, so W(k) = W(k-1) + W(k-2).
Step 3 (evaluation & complexity): compute W(k) bottom-up in increasing order of k (or memoized) so each subproblem is solved once in O(1) time, giving O(n) total time.
Typical mistakes: supplying only one base case for a depth-2 recurrence; stating W(k) = W(k-1) + W(k-2) without justifying disjointness/exhaustiveness; claiming exponential complexity or omitting evaluation order.`,
  t7: `Claim: binary_search returns an index i with a[i] = x if x is in sorted array a, and -1 otherwise.
Invariant: before each iteration, if x appears in a, then its index lies in [lo, hi].
Step 1 (initialization): before the loop, lo = 0 and hi = n - 1, so [lo, hi] covers the entire array and the invariant holds.
Step 2 (maintenance): assume the invariant holds. If a[mid] == x we return mid (correct). If a[mid] < x, because a is sorted every element at index <= mid is < x, so x can only lie in [mid+1, hi], and setting lo = mid + 1 preserves the invariant. If a[mid] > x, because a is sorted every element at index >= mid is > x, so setting hi = mid - 1 preserves the invariant.
Step 3 (termination): each non-returning iteration strictly shrinks hi - lo + 1 (at least by 1, in fact halves it), so the loop terminates. If it exits the loop, lo > hi, so [lo, hi] is empty; by the invariant x cannot be in a, so returning -1 is correct.
Typical mistakes: omitting sortedness when justifying why half the array can be discarded; handling only one of a[mid] < x or a[mid] > x; forgetting to argue why the loop terminates.`,
  t8: `Claim: f(x) = 2 sin x - x on (0, pi) has exactly one local extremum, a local MAXIMUM at x = pi/3, with value f(pi/3) = sqrt(3) - pi/3 (about 0.685).
Step 1 (critical point): f'(x) = 2 cos x - 1. Setting f'(x) = 0 gives cos x = 1/2. In (0, pi) the only solution is x = pi/3 (-pi/3 and 5pi/3 lie outside the interval).
Step 2 (classify): f''(x) = -2 sin x, so f''(pi/3) = -sqrt(3) < 0: the graph is concave down there, so x = pi/3 is a local maximum. (Equivalently, f' > 0 on (0, pi/3) and f' < 0 on (pi/3, pi).)
Step 3 (value): f(pi/3) = 2 * sqrt(3)/2 - pi/3 = sqrt(3) - pi/3.
Typical mistakes: calling the point a minimum (misreading the sign of f'', or assuming every extremum is a minimum); forgetting the derivative of -x; including solutions of cos x = 1/2 outside (0, pi); writing f(pi/3) = sqrt(3)/2 - pi/3 by dropping the factor 2.`,
  t9: `Claim: lim_{x->0} sin(3x)/x = 3.
Step 1 (rewrite): for x != 0, sin(3x)/x = 3 * sin(3x)/(3x).
Step 2 (known limit): with u = 3x, u -> 0 as x -> 0, so sin(3x)/(3x) = sin(u)/u -> 1 by the standard limit sin(u)/u -> 1.
Step 3 (conclude): the limit is 3 * 1 = 3.
Typical mistakes: writing sin(3x) = 3 sin x (false; it happens to give the right number, but the reasoning is invalid); plugging in x = 0 and calling 0/0 the answer or 0; using sin(3x)/x -> 1 without adjusting the denominator.`,
  t10: `Claim: the integral from 0 to pi of x sin x dx equals pi.
Step 1 (choose parts): u = x, v' = sin x, so u' = 1 and v = -cos x (check: (-cos x)' = sin x).
Step 2 (apply): integral = [-x cos x]_0^pi + integral_0^pi cos x dx.
Step 3 (evaluate): [-x cos x]_0^pi = -pi cos(pi) - 0 = pi; integral_0^pi cos x dx = [sin x]_0^pi = 0. Total: pi. (Sanity check: x sin x >= 0 on [0, pi], so the result must be positive.)
Typical mistakes: taking v = cos x (wrong sign), which leads to -pi; choosing u = sin x, which makes the new integral harder; sign errors when subtracting the integral of u'v; evaluating cos(pi) as 1.`,
  t11: `Claim: cos x = x has a solution in (0, pi/2).
Step 1 (set up): let g(x) = cos x - x. g is continuous on [0, pi/2] as a difference of continuous functions, and g(x) = 0 exactly when cos x = x.
Step 2 (endpoints): g(0) = 1 > 0 and g(pi/2) = -pi/2 < 0, opposite signs.
Step 3 (apply IVT): both conditions of the intermediate value theorem hold, so there is c in (0, pi/2) with g(c) = 0, i.e. cos c = c.
Typical mistakes: never stating that g is continuous (a sign change alone does not force a zero); evaluating at the wrong endpoints or getting a sign wrong; concluding about g without translating back to cos c = c.`,
  t12: `Claim: f(x) = x^2 - 4x + 1 has a local MINIMUM at x = 2, with value f(2) = -3 (it is also the global minimum; there is no maximum).
Step 1 (critical point): f'(x) = 2x - 4 = 0 gives x = 2.
Step 2 (classify): f''(x) = 2 > 0, so the graph is concave up and x = 2 is a minimum. (Equivalently f' < 0 for x < 2 and f' > 0 for x > 2.)
Step 3 (value): f(2) = 4 - 8 + 1 = -3.
Typical mistakes: calling the point a maximum (misreading the sign of f''); arithmetic slips in f(2), e.g. 4 - 8 + 1 = 5 or -4; reporting x = 2 as the value instead of f(2) = -3.`,
};
