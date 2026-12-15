import type { TaskContent } from "../types";

export const t11: TaskContent = {
  taskId: "t11",
  statement: "Show that the equation $\\cos x=x$ has a solution in the interval $\\left(0,\\frac{\\pi}{2}\\right)$.",
  givens: [
    "Intermediate value theorem: if $g$ is continuous on $[a,b]$ and $g(a)$, $g(b)$ have opposite signs, then $g(c)=0$ for some $c\\in(a,b)$.",
    "$\\cos0=1$ and $\\cos\\frac{\\pi}{2}=0$.",
  ],
  steps: [
    {
      label: "Set up a function",
      scaffold: "Turn the equation into a zero problem $g(x)=0$, and say why $g$ is continuous on $\\left[0,\\frac{\\pi}{2}\\right]$.",
    },
    {
      label: "Check the endpoints",
      scaffold: "Compute $g(0)$ and $g\\left(\\frac{\\pi}{2}\\right)$ and compare their signs.",
    },
    {
      label: "Apply the theorem",
      scaffold: "Check that every condition of the intermediate value theorem holds, then say what it gives you.",
    },
  ],
  hints: [
    "Move everything to one side: which function $g$ is zero exactly when $\\cos x=x$?",
    "Is $g(x)=\\cos x-x$ continuous? Why?",
    "What are $g(0)$ and $g\\left(\\frac{\\pi}{2}\\right)$?",
    "The theorem has two conditions. Which of them have you checked?",
    "If $g(c)=0$, what does that say about $\\cos c$ and $c$?",
  ],
  sampleAnswers: {
    plan: "I'll rewrite the equation as g(x) = cos x − x = 0 and use the intermediate value theorem on [0, π/2].",
    recall: "The theorem needs g continuous on the interval and opposite signs at the endpoints.",
    explanation:
      "I only checked the signs at the endpoints. The theorem also needs g to be continuous on [0, π/2], which holds because cos x and x are continuous, so their difference is too.",
  },
  gateQuestion: "Without rereading, what two conditions does the intermediate value theorem need?",
  starterQuestion: "Which function is zero exactly when cos x = x?",
  tutor: {
    keywords: [
      {
        test: /function|g\(|set up|continu|zero/i,
        step: 0,
        reply: "Which function is zero exactly at the solutions? And why is it continuous on the interval?",
      },
      {
        test: /endpoint|sign|g\(0\)|positive|negative/i,
        step: 1,
        reply: "Evaluate your function at both ends of the interval. Are the signs different?",
      },
      {
        test: /theorem|ivt|intermediate|conclu/i,
        step: 2,
        reply: "List the theorem's conditions one by one. Have you shown each of them?",
      },
      {
        test: /stuck|confus|lost|unclear/i,
        reply: "Which of your steps do you trust least? Tell me what you have there, even if it's rough.",
      },
    ],
    fallbacks: [
      "What could go wrong if $g$ were not continuous?",
      "Where in your argument do you show each condition of the theorem?",
      "How does $g(c)=0$ answer the original question?",
    ],
    suggestions: [
      "Why do I need continuity?",
      "Which interval should I use?",
      "Do I have to find the solution exactly?",
    ],
  },
  samples: {
    issue: [
      "Let $g(x)=\\cos x-x$. A solution of $\\cos x=x$ is a zero of $g$.",
      "$g(0)=1>0$ and $g\\left(\\frac{\\pi}{2}\\right)=-\\frac{\\pi}{2}<0$.",
      "Since $g$ changes sign, it has a zero $c\\in\\left(0,\\frac{\\pi}{2}\\right)$, so $\\cos c=c$.",
    ],
    repeat: [
      "$g(x)=\\cos x-x$.",
      "$g(0)>0$ and $g\\left(\\frac{\\pi}{2}\\right)<0$.",
      "The sign changes, so $g$ has a zero in between.",
    ],
    clear: [
      "Let $g(x)=\\cos x-x$. It is continuous on $\\left[0,\\frac{\\pi}{2}\\right]$ as the difference of two continuous functions, and $g(x)=0$ exactly when $\\cos x=x$.",
      "$g(0)=1>0$ and $g\\left(\\frac{\\pi}{2}\\right)=0-\\frac{\\pi}{2}<0$: opposite signs.",
      "By the intermediate value theorem there is $c\\in\\left(0,\\frac{\\pi}{2}\\right)$ with $g(c)=0$, that is, $\\cos c=c$.",
    ],
  },
  gap: {
    step: 0,
    title: "Why may you use the intermediate value theorem?",
    detail:
      "The sign change is shown correctly, but a sign change alone does not force a zero: a function can jump over $0$. The theorem also needs $g$ to be continuous on $\\left[0,\\frac{\\pi}{2}\\right]$, and that is never stated.",
    prompt: "Which condition of the theorem is missing from step 1, and why does $g$ satisfy it?",
    revisit: "Setting up: continuity of g",
  },
  repeatNote: "This is the same problem as in your last review. Your earlier explanation is below.",
  supported: [
    "Rewrites the equation as a zero of $g(x)=\\cos x-x$.",
    "Shows $g(0)>0$ and $g\\left(\\frac{\\pi}{2}\\right)<0$.",
    "Concludes that $\\cos c=c$ for some $c$ in the interval.",
  ],
};
