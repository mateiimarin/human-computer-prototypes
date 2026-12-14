import type { TaskContent } from "../types";

export const t3: TaskContent = {
  taskId: "t3",
  statement: "Prove by contradiction that $\\sqrt{2}$ is irrational.",
  givens: [
    "A rational number can be written as $p/q$ with integers $p, q$, $q \\neq 0$, and $\\gcd(p, q) = 1$.",
    "If $m^2$ is even for an integer $m$, then $m$ is even.",
  ],
  steps: [
    {
      label: "Assume the opposite",
      scaffold: "Assume $\\sqrt{2}$ is rational and write it as a fraction in lowest terms.",
      placeholder: "Assume $\\sqrt{2} = p/q$ and state the conditions on $p$ and $q$…",
    },
    {
      label: "Show both are even",
      scaffold: "Square both sides to deduce that $p$ is even, then substitute $p = 2k$ to deduce that $q$ is even.",
      placeholder: "Derive $p^2 = 2q^2$, conclude about $p$, and then about $q$…",
    },
    {
      label: "Reach a contradiction",
      scaffold: "Explain why both $p$ and $q$ being even conflicts with your initial assumption.",
      placeholder: "State the contradiction and conclude that $\\sqrt{2}$ is irrational…",
    },
  ],
  hints: [
    "Start by assuming $\\sqrt{2} = p/q$. What extra condition on $p$ and $q$ makes the fraction reduced?",
    "Square both sides of $\\sqrt{2} = p/q$ and clear the denominator. What does that tell you about $p^2$?",
    "Since $p$ is even, write $p = 2k$ for an integer $k$ and substitute it back into $p^2 = 2q^2$.",
    "Simplify $4k^2 = 2q^2$. What does that force $q^2$ and $q$ to be?",
    "Compare the fact that both $p$ and $q$ are divisible by $2$ with your condition on $\\gcd(p, q)$.",
  ],
  sampleAnswers: {
    plan: "I'll assume sqrt(2) = p/q in lowest terms, square both sides, and look for a common factor.",
    recall: "I assumed p and q are integers with no common factor greater than 1.",
    explanation: "Without assuming p/q is in lowest terms, finding that both p and q are even does not produce a contradiction.",
  },
  gateQuestion: "Without rereading, what condition did you require on $p$ and $q$ at the start?",
  starterQuestion: "If you suppose $\\sqrt{2}$ is rational, how can you write it as a fraction with no common factors?",
  tutor: {
    keywords: [
      {
        test: /assume|rational|lowest|gcd|coprime/i,
        step: 0,
        reply: "When you write $\\sqrt{2} = p/q$, why does it help to require $\\gcd(p, q) = 1$?",
      },
      {
        test: /square|even|2k|substitute/i,
        step: 1,
        reply: "Once you know $p = 2k$, what happens when you plug $2k$ back into $p^2 = 2q^2$?",
      },
      {
        test: /contradict|both|factor|irrational/i,
        step: 2,
        reply: "If both $p$ and $q$ are even, what common factor do they share, and which assumption does that break?",
      },
      {
        test: /stuck|confus|lost|unclear/i,
        reply: "Which of the three steps feels least clear? Write down what you have so far, even if rough.",
      },
    ],
    fallbacks: [
      "What does $p^2 = 2q^2$ tell you about the parity of $p$?",
      "After substituting $p = 2k$, what can you deduce about $q$?",
      "Which part of your opening assumption is violated when both $p$ and $q$ are even?",
    ],
    suggestions: [
      "Why do we need lowest terms?",
      "How do I show q is even?",
      "Where is the contradiction?",
    ],
  },
  samples: {
    issue: [
      "Assume $\\sqrt{2} = p/q$ for some integers $p, q$ with $q \\neq 0$.",
      "Squaring gives $p^2 = 2q^2$, so $p$ is even. Write $p = 2k$; then $4k^2 = 2q^2$, so $q^2 = 2k^2$ and $q$ is also even.",
      "Both $p$ and $q$ are even, which is a contradiction, so $\\sqrt{2}$ is irrational.",
    ],
    repeat: [
      "Suppose $\\sqrt{2} = p/q$ where $p$ and $q$ are integers and $q \\neq 0$.",
      "Then $p^2 = 2q^2$, so $p = 2k$ and $q^2 = 2k^2$, meaning both $p$ and $q$ are even.",
      "Both being even gives a contradiction, so $\\sqrt{2}$ is irrational.",
    ],
    clear: [
      "Assume $\\sqrt{2} = p/q$ for integers $p, q$ with $q \\neq 0$ and $\\gcd(p, q) = 1$ (lowest terms).",
      "Squaring gives $p^2 = 2q^2$, so $p^2$ and hence $p$ is even. Writing $p = 2k$ gives $4k^2 = 2q^2 \\implies q^2 = 2k^2$, so $q$ is also even.",
      "Then $2$ divides both $p$ and $q$, contradicting $\\gcd(p, q) = 1$. Therefore $\\sqrt{2}$ is irrational.",
    ],
  },
  gap: {
    step: 0,
    title: "What makes both numbers being even a contradiction?",
    detail:
      "Your opening assumption allows $p$ and $q$ to share common factors, so discovering that both are even does not conflict with anything you assumed.",
    prompt: "What condition on the fraction $p/q$ rules out $p$ and $q$ sharing a factor of $2$?",
    revisit: "Assume the opposite: state that p/q is in lowest terms",
  },
  repeatNote: "This is the same problem as in your last review. Your earlier explanation is below.",
  supported: [
    "Assumes $\\sqrt{2} = p/q$ in lowest terms with $\\gcd(p, q) = 1$.",
    "Shows both $p$ and $q$ must be even.",
    "Identifies the contradiction with $\\gcd(p, q) = 1$ and concludes.",
  ],
};
