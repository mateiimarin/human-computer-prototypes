import type { TaskContent } from "../types";

export const t7: TaskContent = {
  taskId: "t7",
  statement:
    "Use a loop invariant to prove that `binary_search` returns an index $i$ with $a[i] = x$ whenever $x$ appears in the sorted array $a$, and returns $-1$ otherwise.",
  givens: ["$a[0 \\dots n-1]$ is sorted in non-decreasing order ($a[0] \\leq a[1] \\leq \\dots \\leq a[n-1]$)."],
  code: {
    lang: "python",
    source: `def binary_search(a, x):
    lo, hi = 0, len(a) - 1
    while lo <= hi:
        mid = (lo + hi) // 2
        if a[mid] == x:
            return mid
        elif a[mid] < x:
            lo = mid + 1
        else:
            hi = mid - 1
    return -1`,
  },
  steps: [
    {
      label: "Initialization",
      scaffold: "State the invariant about the search window $a[lo \\dots hi]$ and verify it before the first iteration.",
      placeholder: "State what the window $a[lo \\dots hi]$ guarantees and check $lo = 0, hi = n - 1$…",
    },
    {
      label: "Maintenance",
      scaffold: "Use the sorted order of $a$ to show that discarding either half preserves the invariant.",
      placeholder: "Handle $a[mid] < x$ and $a[mid] > x$ using the fact that $a$ is sorted…",
    },
    {
      label: "Termination",
      scaffold: "Explain why the loop must terminate and what the invariant implies if it exits with $lo > hi$.",
      placeholder: "Show the window shrinks each iteration, then conclude when $lo > hi$…",
    },
  ],
  hints: [
    "If $x$ is in the array at all, where must its index lie relative to $lo$ and $hi$?",
    "Before the loop starts, $lo = 0$ and $hi = n - 1$, so the window is the entire array.",
    "When $a[mid] < x$, why can't $x$ appear at any index $\\leq mid$? Which property of $a$ guarantees that?",
    "Don't forget the symmetric case $a[mid] > x$, where $hi$ becomes $mid - 1$.",
    "When the loop finishes without returning, $lo > hi$, meaning the window $a[lo \\dots hi]$ is empty. What does the invariant say then?",
  ],
  sampleAnswers: {
    plan: "I'll state that if x is in a, it lies in a[lo..hi], then check both branches using sortedness.",
    recall: "Before each iteration, if x is in a, then x is in a[lo..hi].",
    explanation: "I didn't explain why the loop terminates or why discarding half the array relies on a being sorted.",
  },
  gateQuestion: "Without rereading, what does your invariant say about the subarray $a[lo \\dots hi]$?",
  starterQuestion: "If $x$ exists somewhere in $a$, which indices are still candidates before each iteration?",
  tutor: {
    keywords: [
      {
        test: /invariant|init|window|lo|hi/i,
        step: 0,
        reply: "What should be true about $x$ and the range $[lo, hi]$ at the start of every iteration?",
      },
      {
        test: /maint|sort|mid|branch|half/i,
        step: 1,
        reply: "When $a[mid] < x$, why is it safe to rule out every index from $lo$ to $mid$?",
      },
      {
        test: /terminat|shrink|empty|-1|end/i,
        step: 2,
        reply: "How do you know $hi - lo$ cannot stay non-negative forever, and what does an empty range $[lo, hi]$ mean?",
      },
      {
        test: /stuck|confus|lost|unclear/i,
        reply: "Which of initialization, maintenance, or termination feels least solid right now?",
      },
    ],
    fallbacks: [
      "Where does the assumption that $a$ is sorted enter your maintenance argument?",
      "Have you checked both $a[mid] < x$ and $a[mid] > x$?",
      "What happens to the size of the interval $[lo, hi]$ after each iteration that doesn't return?",
    ],
    suggestions: [
      "How do I phrase the invariant?",
      "Why does sortedness matter?",
      "How do I prove termination?",
    ],
  },
  samples: {
    issue: [
      "Invariant: if $x$ is in $a$, then $x$ is in $a[lo \\dots hi]$. Before the loop, $lo = 0$ and $hi = n-1$, which covers all of $a$.",
      "If $a[mid] == x$ we return $mid$. Otherwise we move $lo$ or $hi$ to narrow the search window.",
      "When $lo > hi$, the range is empty, so $x$ is not in $a$ and $-1$ is returned.",
    ],
    repeat: [
      "Invariant: if $x$ is in $a$, then $x$ is in $a[lo \\dots hi]$. Initially $lo = 0, hi = n-1$.",
      "Each iteration checks $mid$ and narrows the search window to the half that contains $x$.",
      "When $lo > hi$ the window is empty, so returning $-1$ is correct.",
    ],
    clear: [
      "Invariant: before each iteration, if $x$ appears in $a$, then its index lies in $[lo, hi]$. Initially $lo = 0, hi = n - 1$, covering the full array.",
      "Assume the invariant holds. If $a[mid] = x$, returning $mid$ is correct. If $a[mid] < x$, since $a$ is sorted every element in $a[lo \\dots mid]$ is $< x$, so $x$ can only be in $[mid+1, hi]$; setting $lo = mid + 1$ preserves the invariant. Symmetrically, if $a[mid] > x$, $x$ cannot be in $a[mid \\dots hi]$, so setting $hi = mid - 1$ preserves it.",
      "Every non-returning iteration strictly reduces $hi - lo + 1$, so the loop terminates. If it exits with $lo > hi$, the range $[lo, hi]$ is empty, so by the invariant $x$ is not in $a$ and returning $-1$ is correct.",
    ],
  },
  gap: {
    step: 1,
    title: "Why can you safely discard half the array?",
    detail:
      "Saying the loop narrows the search window does not show why $x$ cannot lie in the discarded half. Both branches ($a[mid] < x$ and $a[mid] > x$) rely on $a$ being sorted.",
    prompt: "If $a[mid] < x$, what does the sorted order of $a$ tell you about every element to the left of $mid$?",
    revisit: "Maintenance: justify both discarded halves using sortedness",
  },
  repeatNote: "This is the same problem as in your last review. Your earlier explanation is below.",
  supported: [
    "States the search-window invariant and checks $lo = 0, hi = n - 1$.",
    "Justifies both $a[mid] < x$ and $a[mid] > x$ using the sorted order of $a$.",
    "Shows the window strictly shrinks and concludes when $lo > hi$.",
  ],
};
