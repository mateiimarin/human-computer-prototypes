import type { TaskContent } from "../types";

export const t9: TaskContent = {
  taskId: "t9",
  statement: "Compute $\\displaystyle\\lim_{x\\to0}\\frac{\\sin(3x)}{x}$ and justify each step.",
  givens: ["$\\displaystyle\\lim_{u\\to0}\\frac{\\sin u}{u}=1$."],
  steps: [
    {
      label: "Rewrite the quotient",
      scaffold: "Multiply and divide by $3$ so that the argument of the sine also appears in the denominator.",
    },
    {
      label: "Use the known limit",
      scaffold: "Substitute $u=3x$. Where does $u$ go as $x\\to0$, and what does the given limit say about $\\frac{\\sin u}{u}$?",
    },
    {
      label: "Conclude",
      scaffold: "Combine the constant factor with the limit from step 2.",
    },
  ],
  hints: [
    "The given limit needs the same expression inside the sine and in the denominator. What is inside the sine here?",
    "Write $\\frac{\\sin(3x)}{x}=3\\cdot\\frac{\\sin(3x)}{3x}$. Why is that allowed?",
    "Is $\\sin(3x)$ the same as $3\\sin x$? Try $x=\\frac{\\pi}{3}$.",
    "Let $u=3x$. As $x\\to0$, what happens to $u$?",
    "Constants can be pulled out of a limit: $\\lim 3\\,g(x)=3\\lim g(x)$.",
  ],
  sampleAnswers: {
    plan: "I'll reshape the quotient so it matches sin u / u, then use the known limit.",
    recall: "The known limit is sin u / u → 1 as u → 0.",
    explanation:
      "I pulled the 3 out of the sine, but sin(3x) is not 3 sin x. I should instead multiply and divide by 3 so I get sin(3x)/(3x), which tends to 1.",
  },
  gateQuestion: "Without rereading, what limit are you given, and what must match for you to use it?",
  starterQuestion: "What would you need in the denominator to use the limit you are given?",
  tutor: {
    keywords: [
      {
        test: /rewrite|multipl|divid|3x|denominator/i,
        step: 0,
        reply: "Which expression sits inside the sine? Can you make the same expression appear in the denominator without changing the value?",
      },
      {
        test: /substitut|u ?=|known|sin ?u|given/i,
        step: 1,
        reply: "If $u=3x$, where does $u$ go as $x\\to0$? Then which limit can you use?",
      },
      {
        test: /answer|result|conclu|equal|3$/i,
        step: 2,
        reply: "Your limit is a constant times something you know. What is the product?",
      },
      {
        test: /stuck|confus|lost|unclear/i,
        reply: "Which of your steps do you trust least? Tell me what you have there, even if it's rough.",
      },
    ],
    fallbacks: [
      "Is every step an equality that holds for all $x\\neq0$?",
      "Does $\\sin(3x)=3\\sin x$? Check it with a value of $x$.",
      "What does the given limit need before you can apply it?",
    ],
    suggestions: [
      "Can I pull the 3 out of the sine?",
      "Why can I substitute u = 3x?",
      "Can I just plug in x = 0?",
    ],
  },
  samples: {
    issue: [
      "$\\sin(3x)=3\\sin x$, so $\\frac{\\sin(3x)}{x}=3\\cdot\\frac{\\sin x}{x}$.",
      "By the given limit, $\\frac{\\sin x}{x}\\to1$ as $x\\to0$.",
      "So $\\displaystyle\\lim_{x\\to0}\\frac{\\sin(3x)}{x}=3\\cdot1=3$.",
    ],
    repeat: [
      "Taking the 3 out of the sine: $\\frac{\\sin(3x)}{x}=\\frac{3\\sin x}{x}$.",
      "$\\frac{\\sin x}{x}\\to1$.",
      "The limit is $3$.",
    ],
    clear: [
      "For $x\\neq0$, $\\frac{\\sin(3x)}{x}=3\\cdot\\frac{\\sin(3x)}{3x}$.",
      "Let $u=3x$. As $x\\to0$, $u\\to0$, so $\\frac{\\sin(3x)}{3x}=\\frac{\\sin u}{u}\\to1$ by the given limit.",
      "Therefore $\\displaystyle\\lim_{x\\to0}\\frac{\\sin(3x)}{x}=3\\cdot1=3$.",
    ],
  },
  gap: {
    step: 0,
    title: "Is the first rewrite an equality?",
    detail:
      "The final number is right, but it is reached through $\\sin(3x)=3\\sin x$, which is false in general. A correct answer from an invalid step does not justify the limit.",
    prompt: "Try $x=\\frac{\\pi}{3}$: what are $\\sin(3x)$ and $3\\sin x$? How else can you bring a $3$ into play?",
    revisit: "Rewriting: the sine is not linear",
  },
  repeatNote: "This is the same problem as in your last review. Your earlier explanation is below.",
  supported: [
    "Aims to reshape the quotient so the given limit applies.",
    "Uses the given limit $\\frac{\\sin u}{u}\\to1$.",
    "Pulls the constant factor out and finds $3$.",
  ],
};
