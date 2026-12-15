import type { TaskContent } from "../types";

export const t12: TaskContent = {
  taskId: "t12",
  statement:
    "Find the extremum of $f(x)=x^2-4x+1$: say whether it is a minimum or a maximum, where it is, and what its value is there.",
  givens: [],
  steps: [
    {
      label: "Find the critical point",
      scaffold: "Differentiate $f$ and solve $f'(x)=0$.",
    },
    {
      label: "Minimum or maximum?",
      scaffold: "Compute $f''(x)$ and look at its sign, or check how the sign of $f'$ changes around the critical point.",
    },
    {
      label: "Value at the extremum",
      scaffold: "Put the critical point back into $f(x)=x^2-4x+1$ and simplify.",
    },
  ],
  hints: [
    "What is the derivative of $x^2-4x+1$?",
    "Solve $2x-4=0$. Where does the tangent line become horizontal?",
    "What is $f''(x)$? Is it positive or negative?",
    "If $f''$ is positive, does the graph curve up or down at that point?",
    "Substitute $x=2$ into $f$. Do you get $2^2-4\\cdot2+1$?",
  ],
  sampleAnswers: {
    plan: "I'll find where the derivative is zero, use the second derivative to tell min from max, then plug the point into f.",
    recall: "The critical point is where f'(x) = 2x − 4 = 0, so x = 2.",
    explanation:
      "I found the right point but did not check the sign of the second derivative. f''(x) = 2 is positive, so the graph curves up and the point is a minimum.",
  },
  gateQuestion: "Without rereading, what equation did you solve to find the critical point?",
  starterQuestion: "What is the derivative of f, and where is it zero?",
  tutor: {
    keywords: [
      {
        test: /deriv|f'|critical|zero/i,
        step: 0,
        reply: "Write out $f'(x)$ term by term. For which $x$ is it zero?",
      },
      {
        test: /min|max|second|f''|concav|sign|parabola/i,
        step: 1,
        reply: "What sign does $f''$ have, and what does that say about the shape of the graph at your point?",
      },
      {
        test: /value|plug|substitut|evaluat/i,
        step: 2,
        reply: "Substitute your critical point into $f$. What do you get?",
      },
      {
        test: /stuck|confus|lost|unclear/i,
        reply: "Which of your steps do you trust least? Tell me what you have there, even if it's rough.",
      },
    ],
    fallbacks: [
      "If $f''$ is positive at a point, does the graph curve up or down there?",
      "Does $f$ get bigger or smaller just before and just after your point?",
      "What does the graph of $x^2$ look like, and how does $-4x+1$ change that?",
    ],
    suggestions: [
      "How do I tell a minimum from a maximum?",
      "Is the critical point the answer?",
      "What is f(2)?",
    ],
  },
  samples: {
    issue: [
      "$f'(x)=2x-4=0$, so $x=2$.",
      "$f''(x)=2$, which is not zero, so $x=2$ is a maximum.",
      "$f(2)=4-8+1=-3$.",
    ],
    repeat: [
      "$f'(x)=2x-4=0$ gives $x=2$.",
      "$f''(2)=2$, so it is a maximum.",
      "$f(2)=-3$.",
    ],
    clear: [
      "$f'(x)=2x-4$. Setting it to zero gives $x=2$.",
      "$f''(x)=2>0$, so the graph curves upward and $x=2$ is a minimum.",
      "$f(2)=2^2-4\\cdot2+1=-3$, so the minimum value is $-3$.",
    ],
  },
  gap: {
    step: 1,
    title: "What does the sign of the second derivative tell you?",
    detail:
      "The critical point and its value are correct, but the conclusion does not follow from the second derivative. A non-zero $f''$ only says the point is an extremum; whether it is a minimum or a maximum depends on whether $f''$ is positive or negative.",
    prompt: "$f''(2)=2$ is positive. Does the graph curve up or down there, and what kind of point is that?",
    revisit: "Second derivative test: reading its sign",
  },
  repeatNote: "This is the same problem as in your last review. Your earlier explanation is below.",
  supported: [
    "Differentiates $f$ and finds $x=2$.",
    "Computes $f''(x)=2$.",
    "Evaluates $f(2)=-3$.",
  ],
};
