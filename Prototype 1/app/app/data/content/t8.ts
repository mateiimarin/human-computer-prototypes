import type { TaskContent } from "../types";

export const t8: TaskContent = {
  taskId: "t8",
  statement:
    "Let $f(x)=2\\sin x-x$ on the interval $(0,\\pi)$. Find the point where $f$ has a local extremum, decide whether it is a minimum or a maximum, and give the value of $f$ there.",
  givens: [
    "$\\frac{d}{dx}\\sin x=\\cos x$ and $\\frac{d}{dx}\\cos x=-\\sin x$.",
    "$\\cos\\frac{\\pi}{3}=\\frac{1}{2}$ and $\\sin\\frac{\\pi}{3}=\\frac{\\sqrt{3}}{2}$.",
  ],
  steps: [
    {
      label: "Find the critical point",
      scaffold: "Differentiate $f$, set $f'(x)=0$, and keep only the solutions that lie in $(0,\\pi)$.",
    },
    {
      label: "Minimum or maximum?",
      scaffold: "Compute $f''(x)$ and look at its sign at the critical point, or check how the sign of $f'$ changes around it.",
    },
    {
      label: "Value at the extremum",
      scaffold: "Put the critical point back into $f(x)=2\\sin x-x$ and simplify.",
    },
  ],
  hints: [
    "What is the derivative of $2\\sin x$, and what is the derivative of $-x$?",
    "Setting $2\\cos x-1=0$ gives $\\cos x=\\frac12$. Which angle in $(0,\\pi)$ has that cosine?",
    "Differentiate once more. What is $f''(x)$?",
    "Is $\\sin x$ positive or negative between $0$ and $\\pi$? What does that make the sign of $f''$?",
    "Evaluate $2\\sin\\frac{\\pi}{3}$ first, then subtract $\\frac{\\pi}{3}$.",
  ],
  sampleAnswers: {
    plan: "I'll find where the derivative is zero, use the second derivative to tell min from max, then plug the point into f.",
    recall: "The critical point is where 2cos x − 1 = 0, so x = π/3.",
    explanation:
      "I only looked at the sign of the second derivative and read it the wrong way round. f''(π/3) = −√3 is negative, so the graph bends down there and the point is a maximum, not a minimum.",
  },
  gateQuestion: "Without rereading, what equation did you solve to find the critical point?",
  starterQuestion: "What is the derivative of f, and where in (0, π) is it zero?",
  tutor: {
    keywords: [
      {
        test: /deriv|f'|critical|zero|cos/i,
        step: 0,
        reply: "Write out $f'(x)$ term by term. Which values of $x$ in $(0,\\pi)$ make it zero?",
      },
      {
        test: /min|max|second|f''|concav|sign/i,
        step: 1,
        reply: "What sign does $f''$ have at your critical point, and what does that sign say about the shape of the graph?",
      },
      {
        test: /value|plug|substitut|evaluat|sqrt|√/i,
        step: 2,
        reply: "Substitute your critical point into $f$. What is $2\\sin\\frac{\\pi}{3}$ on its own?",
      },
      {
        test: /stuck|confus|lost|unclear/i,
        reply: "Which of your steps do you trust least? Tell me what you have there, even if it's rough.",
      },
    ],
    fallbacks: [
      "How do you know your critical point lies inside $(0,\\pi)$?",
      "If $f''$ is negative at a point, does the graph curve up or down there?",
      "Does $f$ get bigger or smaller just before and just after your point?",
    ],
    suggestions: [
      "How do I tell a minimum from a maximum?",
      "Are there other solutions of cos x = 1/2?",
      "What is sin(π/3)?",
    ],
  },
  samples: {
    issue: [
      "$f'(x)=2\\cos x-1=0$, so $\\cos x=\\frac12$ and $x=\\frac{\\pi}{3}$.",
      "$f''(x)=-2\\sin x$, so $f''(\\frac{\\pi}{3})=-\\sqrt3$. The second derivative is not zero, so this is a minimum.",
      "$f(\\frac{\\pi}{3})=2\\cdot\\frac{\\sqrt3}{2}-\\frac{\\pi}{3}=\\sqrt3-\\frac{\\pi}{3}\\approx0.685$.",
    ],
    repeat: [
      "$f'(x)=2\\cos x-1=0$ gives $x=\\frac{\\pi}{3}$.",
      "$f''(\\frac{\\pi}{3})=-\\sqrt3$, which is below zero, so $f$ has its lowest point here.",
      "$f(\\frac{\\pi}{3})=\\sqrt3-\\frac{\\pi}{3}$.",
    ],
    clear: [
      "$f'(x)=2\\cos x-1$. Setting it to zero gives $\\cos x=\\frac12$; the only solution in $(0,\\pi)$ is $x=\\frac{\\pi}{3}$.",
      "$f''(x)=-2\\sin x$, so $f''(\\frac{\\pi}{3})=-\\sqrt3<0$. The graph bends downward there, so $x=\\frac{\\pi}{3}$ is a local maximum.",
      "$f(\\frac{\\pi}{3})=2\\cdot\\frac{\\sqrt3}{2}-\\frac{\\pi}{3}=\\sqrt3-\\frac{\\pi}{3}\\approx0.685$. This is the maximum value.",
    ],
  },
  gap: {
    step: 1,
    title: "What does the sign of the second derivative tell you?",
    detail:
      "The second derivative at the critical point is computed correctly, but the conclusion does not follow from its sign. A non-zero $f''$ only says the point is an extremum; whether it is a minimum or a maximum depends on whether $f''$ is positive or negative.",
    prompt: "$f''(\\frac{\\pi}{3})$ is negative. Does the graph curve up or down there, and what kind of point is that?",
    revisit: "Second derivative test: reading its sign",
  },
  repeatNote: "This is the same problem as in your last review. Your earlier explanation is below.",
  supported: [
    "Differentiates $f$ correctly and finds $x=\\frac{\\pi}{3}$ in $(0,\\pi)$.",
    "Computes $f''(\\frac{\\pi}{3})=-\\sqrt3$.",
    "Evaluates $f(\\frac{\\pi}{3})=\\sqrt3-\\frac{\\pi}{3}$.",
  ],
};
