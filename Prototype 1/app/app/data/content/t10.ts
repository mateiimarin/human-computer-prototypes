import type { TaskContent } from "../types";

export const t10: TaskContent = {
  taskId: "t10",
  statement: "Compute $\\displaystyle\\int_0^{\\pi}x\\sin x\\,dx$.",
  givens: [
    "Integration by parts: $\\displaystyle\\int_a^b u\\,v'\\,dx=\\big[u\\,v\\big]_a^b-\\int_a^b u'\\,v\\,dx$.",
    "$\\cos0=1$, $\\cos\\pi=-1$, $\\sin0=\\sin\\pi=0$.",
  ],
  steps: [
    {
      label: "Choose the parts",
      scaffold: "Decide which factor to differentiate ($u$) and which to integrate ($v'$). Write down $u'$ and $v$.",
    },
    {
      label: "Apply the formula",
      scaffold: "Put your $u$, $v$ and $u'$ into the integration by parts formula, with the bounds $0$ and $\\pi$.",
    },
    {
      label: "Evaluate",
      scaffold: "Evaluate the boundary term and the remaining integral, then add them.",
    },
  ],
  hints: [
    "Which factor becomes simpler when you differentiate it: $x$ or $\\sin x$?",
    "With $u=x$ and $v'=\\sin x$: what is an antiderivative $v$ of $\\sin x$? Check it by differentiating.",
    "Mind the signs: the formula subtracts $\\int u'v$, and $v$ itself carries a minus sign.",
    "What is $-x\\cos x$ at $x=\\pi$ and at $x=0$?",
    "Sanity check: $x\\sin x\\geq0$ on $[0,\\pi]$. Can the integral be negative?",
  ],
  sampleAnswers: {
    plan: "I'll differentiate x and integrate sin x, then apply integration by parts and evaluate.",
    recall: "u = x and v' = sin x, so u' = 1 and v = −cos x.",
    explanation:
      "I took cos x as the antiderivative of sin x, but its derivative is −sin x. With v = −cos x the boundary term becomes π instead of −π, which also fits the integrand being non-negative.",
  },
  gateQuestion: "Without rereading, which factor did you choose as u, and what is v?",
  starterQuestion: "Which factor gets simpler when you differentiate it?",
  tutor: {
    keywords: [
      {
        test: /choose|u ?=|which|factor|antideriv|v ?=/i,
        step: 0,
        reply: "Which choice makes the new integral $\\int u'v$ easier? And does your $v$ differentiate back to $\\sin x$?",
      },
      {
        test: /formula|parts|apply|boundary/i,
        step: 1,
        reply: "Write the formula with your $u$ and $v$ filled in. Where do the minus signs end up?",
      },
      {
        test: /evaluat|bound|pi|π|answer|result|negative/i,
        step: 2,
        reply: "Evaluate the boundary term at $\\pi$ and at $0$ separately. Does the sign of your result fit the integrand?",
      },
      {
        test: /stuck|confus|lost|unclear/i,
        reply: "Which of your steps do you trust least? Tell me what you have there, even if it's rough.",
      },
    ],
    fallbacks: [
      "How can you check that $v$ is really an antiderivative of $\\sin x$?",
      "Is $x\\sin x$ positive or negative on $(0,\\pi)$? What does that say about the answer?",
      "What is $\\int_0^\\pi\\cos x\\,dx$?",
    ],
    suggestions: [
      "Should u be x or sin x?",
      "What is the antiderivative of sin x?",
      "Can this integral be negative?",
    ],
  },
  samples: {
    issue: [
      "Let $u=x$ and $v'=\\sin x$, so $u'=1$ and $v=\\cos x$.",
      "$\\displaystyle\\int_0^{\\pi}x\\sin x\\,dx=\\big[x\\cos x\\big]_0^{\\pi}-\\int_0^{\\pi}\\cos x\\,dx$.",
      "$=\\pi\\cos\\pi-0-\\big[\\sin x\\big]_0^{\\pi}=-\\pi-0=-\\pi$.",
    ],
    repeat: [
      "$u=x$, $v=\\cos x$.",
      "Parts gives $\\big[x\\cos x\\big]_0^{\\pi}-\\int_0^{\\pi}\\cos x\\,dx$.",
      "The result is $-\\pi$.",
    ],
    clear: [
      "Let $u=x$ and $v'=\\sin x$, so $u'=1$ and $v=-\\cos x$ (check: $(-\\cos x)'=\\sin x$).",
      "$\\displaystyle\\int_0^{\\pi}x\\sin x\\,dx=\\big[-x\\cos x\\big]_0^{\\pi}+\\int_0^{\\pi}\\cos x\\,dx$.",
      "$\\big[-x\\cos x\\big]_0^{\\pi}=-\\pi\\cos\\pi-0=\\pi$ and $\\int_0^{\\pi}\\cos x\\,dx=\\big[\\sin x\\big]_0^{\\pi}=0$, so the integral is $\\pi$.",
    ],
  },
  gap: {
    step: 0,
    title: "Is v really an antiderivative of sin x?",
    detail:
      "The choice $u=x$ is good and the formula is applied correctly, but $v=\\cos x$ differentiates to $-\\sin x$. The sign error carries through to a negative result, although $x\\sin x\\geq0$ on $[0,\\pi]$.",
    prompt: "Differentiate your $v$. Do you get $\\sin x$ back? Could the integral of a non-negative function be $-\\pi$?",
    revisit: "Choosing the parts: the antiderivative of sin x",
  },
  repeatNote: "This is the same problem as in your last review. Your earlier explanation is below.",
  supported: [
    "Chooses $u=x$ to differentiate and $\\sin x$ to integrate.",
    "Applies the integration by parts formula with the bounds.",
    "Evaluates the boundary term and the remaining integral.",
  ],
};
