import type { TaskContent } from "../types";
import { classificationSteps, secondDerivativeTest } from "./critical-points";

/** Variant B's exercise. Same method and difficulty as the other variant's, different function and answer. */
export const saddleB: TaskContent = {
  taskId: "saddle-b",
  statement: "Find the minimum of $f(x)=x^2-4x+1$: where it is, and what its value is there.",
  givens: secondDerivativeTest,
  steps: classificationSteps,
  hints: [
    "Start with the derivative of $f$. Differentiate each term separately.",
    "Set $f'(x)=0$. It is a linear equation: solve it for $x$.",
    "Take the second derivative $f''(x)$. Is it positive or negative? That tells you minimum or maximum.",
    "Put your $x$ back into $f$ (not into $f'$) to get the value at the minimum.",
    "Check your answer: $f'$ should be zero at your $x$, and the value should be lower than $f$ at nearby points.",
  ],
  sampleAnswers: {
    plan: "I'll differentiate, set the derivative to zero and solve for x.",
    recall: "At a minimum the derivative is zero and the second derivative is positive.",
    explanation: "I solved the equation with the wrong sign, so my $x$ was off.",
  },
  gateQuestion: "Without looking back, what has to be true of $f'$ at a minimum?",
  starterQuestion: "What has to be true of the derivative at a minimum?",
  tutor: {
    keywords: [
      { test: /deriv|differentiat|f'|slope/i, step: 0, reply: "What is the derivative of each term? What happens to the constant?" },
      { test: /zero|solve|critical|equation/i, step: 1, reply: "What does $f'(x)$ have to equal at the minimum? Which $x$ makes that true?" },
      { test: /second|min|max|value|sign/i, step: 2, reply: "What is the sign of $f''$? Where do you plug $x$ in to get the value?" },
      { test: /stuck|confus|lost|unclear/i, reply: "Which of your three steps feels least solid right now? Tell me what you have there, even if it's rough." },
    ],
    fallbacks: [
      "What does the derivative have to equal at a minimum?",
      "Which step could you try next?",
      "Have you checked the sign of the second derivative?",
    ],
    suggestions: ["How do I find the minimum?", "What is the derivative of this?", "Is my answer right?"],
  },
  samples: {
    issue: [
      "$f'(x)=2x+4$.",
      "Setting $f'(x)=0$ gives $x=-2$.",
      "$f''(x)=2>0$, so it is a minimum at $x=-2$.",
    ],
    repeat: [
      "$f'(x)=2x+4$.",
      "$f'(x)=0$ gives $x=-2$.",
      "$f''=2>0$: a minimum at $x=-2$.",
    ],
    clear: [
      "$f'(x)=2x-4$.",
      "$f'(x)=0$ gives $x=2$.",
      "$f''(x)=2>0$, so it is a minimum. $f(2)=-3$.",
    ],
  },
  gap: {
    step: 1,
    title: "Check the solution of $f'(x)=0$",
    detail: "The derivative is not zero at the $x$ you found. Check the sign when you solve the equation.",
    prompt: "Put your $x$ back into $f'(x)$. Do you get zero?",
    revisit: "Setting the derivative to zero",
  },
  repeatNote: "This is the same problem as in your last review. Your earlier explanation is below.",
  supported: [
    "Computes the derivative correctly.",
    "Solves $f'(x)=0$ correctly.",
    "Uses $f''$ to classify the point and finds the value.",
  ],
};
