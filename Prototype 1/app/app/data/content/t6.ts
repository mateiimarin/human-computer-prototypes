import type { TaskContent } from "../types";

export const t6: TaskContent = {
  taskId: "t6",
  statement:
    "A staircase has $n$ steps. Each move climbs either $1$ or $2$ steps. Design a dynamic programming recurrence for $W(n)$, the number of distinct ways to reach step $n$, and justify why it is correct.",
  givens: ["$n \\geq 1$ is an integer.", "Two sequences of moves are distinct if they differ in order (e.g. $1+2 \\neq 2+1$)."],
  steps: [
    {
      label: "State & base cases",
      scaffold: "Define what $W(k)$ counts and determine the smallest base values needed.",
      placeholder: "Define $W(k)$ clearly and give the base cases…",
    },
    {
      label: "Recurrence relation",
      scaffold: "Partition all valid ways to reach step $k$ by the size of the final move.",
      placeholder: "Write $W(k)$ in terms of earlier values and explain why no way is missed or double-counted…",
    },
    {
      label: "Evaluation & complexity",
      scaffold: "State the bottom-up order in which $W(k)$ is computed and its time complexity.",
      placeholder: "Describe how to compute $W(n)$ without recomputation and give the time complexity…",
    },
  ],
  hints: [
    "How many ways are there to reach step $1$? What about step $2$?",
    "Look at the very last move you take to land on step $k$ (for $k \\geq 3$). What are the only two possibilities?",
    "If the last move is $1$ step, which step were you on just before? What if the last move is $2$ steps?",
    "Why can't a sequence ending in a $1$-step move ever be identical to one ending in a $2$-step move?",
    "If you fill an array from $k = 1$ up to $n$, how much work does each entry take?",
  ],
  sampleAnswers: {
    plan: "I'll define W(k) as the number of ways to reach step k, check k = 1 and k = 2, and split by the last move.",
    recall: "W(k) = W(k-1) + W(k-2) because the final move is either 1 step or 2 steps.",
    explanation: "I only gave one base case W(1) = 1, but the recurrence W(k) = W(k-1) + W(k-2) looks two steps back, so W(2) cannot be computed without a second base case.",
  },
  gateQuestion: "Without rereading, how does your recurrence split the ways to reach step $k$?",
  starterQuestion: "If you are standing on step $k$, which earlier steps could you have jumped from on your very last move?",
  tutor: {
    keywords: [
      {
        test: /base|W\(1\)|W\(2\)|W\(0\)|state/i,
        step: 0,
        reply: "How many earlier values does your recurrence look back to? Make sure your base cases cover all of them.",
      },
      {
        test: /recurrence|last|move|double|disjoint/i,
        step: 1,
        reply: "If you group sequences by their last move ($1$ or $2$), could any sequence belong to both groups?",
      },
      {
        test: /complex|order|bottom|table|O\(/i,
        step: 2,
        reply: "In what order should you fill $W(1), \\dots, W(n)$ so the needed subproblems are already computed?",
      },
      {
        test: /stuck|confus|lost|unclear/i,
        reply: "Try listing all valid move sequences for $n = 1, 2, 3$. What pattern do you notice in their last move?",
      },
    ],
    fallbacks: [
      "What are the possible sizes of the very last move that lands on step $k$?",
      "Why are the two cases in your recurrence disjoint and exhaustive?",
      "How many operations does computing $W(k)$ take once $W(k-1)$ and $W(k-2)$ are stored?",
    ],
    suggestions: [
      "Which base cases do I need?",
      "Why aren't ways double-counted?",
      "How do I argue the complexity?",
    ],
  },
  samples: {
    issue: [
      "Let $W(k)$ be the number of ways to reach step $k$. Base case: $W(1) = 1$.",
      "For $k \\geq 2$, the last move is either $1$ step (from $k-1$) or $2$ steps (from $k-2$). These cases are disjoint, so $W(k) = W(k-1) + W(k-2)$.",
      "Compute $W(1), W(2), \\dots, W(n)$ in order. Each step takes $O(1)$ time, so total time is $O(n)$.",
    ],
    repeat: [
      "Let $W(k)$ be the number of ways to reach step $k$, with $W(1) = 1$.",
      "Since every path ends with a $1$-step or $2$-step move, $W(k) = W(k-1) + W(k-2)$ for $k \\geq 2$.",
      "Filling the table bottom-up from $1$ to $n$ takes $O(n)$ time.",
    ],
    clear: [
      "Let $W(k)$ be the number of distinct ways to reach step $k$. Base cases: $W(1) = 1$ (one $1$-step) and $W(2) = 2$ ($1+1$ or $2$).",
      "For $k \\geq 3$, every valid sequence ends with either a $1$-step from $k-1$ or a $2$-step from $k-2$. These two sets are disjoint and cover all ways, so $W(k) = W(k-1) + W(k-2)$.",
      "Compute $W(k)$ bottom-up for $k = 3, \\dots, n$ storing previous values. Each entry takes $O(1)$ work, giving $O(n)$ time overall.",
    ],
  },
  gap: {
    step: 0,
    title: "Can your recurrence compute $W(2)$?",
    detail:
      "The recurrence $W(k) = W(k-1) + W(k-2)$ uses two previous entries, but you only defined $W(1)$ without giving $W(0)$ or $W(2)$.",
    prompt: "Which base case is missing so that the recurrence never refers to an undefined entry?",
    revisit: "State & base cases: provide enough base cases for a depth-2 recurrence",
  },
  repeatNote: "This is the same problem as in your last review. Your earlier explanation is below.",
  supported: [
    "Defines $W(k)$ and supplies both base cases needed for the recurrence.",
    "Partitions ways by the final move into disjoint, exhaustive cases.",
    "Gives a bottom-up evaluation order with $O(n)$ time complexity.",
  ],
};
