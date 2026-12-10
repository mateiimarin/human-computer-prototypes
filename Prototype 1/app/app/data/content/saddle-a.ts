import type { TaskContent } from "../types";
import { classificationSteps, secondDerivativeTest } from "./critical-points";

/** Variant A's exercise. Same method and difficulty as variant B's, different function and answer. */
export const saddleA: TaskContent = {
  taskId: "saddle-a",
  statement:
    "Find all critical points of $f(x,y)=x^3+y^3-3xy$ and classify each one as a local minimum, a local maximum or a saddle point.",
  givens: secondDerivativeTest,
  steps: classificationSteps,
  hints: [
    "A critical point is where both first partial derivatives are zero. Start by computing $f_x$ and $f_y$.",
    "Set $f_x=0$ and $f_y=0$. Can you solve one of the two equations for one variable in terms of the other?",
    "Substitute that into the other equation to get one equation in a single variable. Factor it instead of dividing, so no solution is lost.",
    "Compute $f_{xx}$, $f_{yy}$ and $f_{xy}$, then evaluate $D$ separately at each critical point you found.",
    "The sign of $D$ decides between a saddle point and an extremum. Where $D>0$, the sign of $f_{xx}$ decides minimum or maximum.",
  ],
  sampleAnswers: {
    plan: "I'll compute both partial derivatives and set them to zero, then solve the system by substitution.",
    recall: "A critical point is a point where both partial derivatives are zero.",
    explanation: "I divided $x^4=x$ by $x$, which assumes $x\\neq0$, so I lost the critical point at $x=0$.",
  },
  gateQuestion: "Without looking back, what has to be true at a critical point?",
  starterQuestion: "What has to be true of the partial derivatives at a critical point?",
  tutor: {
    keywords: [
      { test: /critical|partial|deriv|solve|system/i, step: 0, reply: "What do $f_x$ and $f_y$ have to equal at a critical point? Which equation is easiest to solve for one variable?" },
      { test: /second|hessian|f_?xx|f_?yy|f_?xy|\bD\b/i, step: 1, reply: "Which second partial derivatives does $D$ need? Differentiate $f_x$ and $f_y$ once more." },
      { test: /classif|saddle|min|max/i, step: 2, reply: "What is the sign of $D$ at each point? What does the test say about that sign?" },
      { test: /stuck|confus|lost|unclear/i, reply: "Which of your three steps feels least solid right now? Tell me what you have there, even if it's rough." },
    ],
    fallbacks: [
      "What do the partial derivatives have to equal at a critical point?",
      "Which step could you try next with the second derivative test?",
      "Have you checked every solution of the system, not just one?",
    ],
    suggestions: ["How do I find the critical points?", "Which derivatives does D need?", "Is my classification right?"],
  },
  samples: {
    issue: [
      "$f_x=3x^2-3y=0$ and $f_y=3y^2-3x=0$, so $y=x^2$ and $x^4=x$.\nDividing by $x$ gives $x^3=1$, so $x=1$. The critical point is $(1,1)$.",
      "$f_{xx}=6x$, $f_{yy}=6y$, $f_{xy}=-3$, so $D=36xy-9$.",
      "At $(1,1)$: $D=27>0$ and $f_{xx}=6>0$, so it is a local minimum.",
    ],
    repeat: [
      "$f_x=3x^2-3y$, $f_y=3y^2-3x$. With $y=x^2$ I get $x^3=1$, so the only critical point is $(1,1)$.",
      "$f_{xx}=6x$, $f_{yy}=6y$, $f_{xy}=-3$, so $D=36xy-9$.",
      "At $(1,1)$: $D=27>0$ and $f_{xx}>0$, a local minimum.",
    ],
    clear: [
      "$f_x=3x^2-3y=0$ and $f_y=3y^2-3x=0$, so $y=x^2$ and $x^4=x$, i.e. $x(x^3-1)=0$.\nSo $x=0$ or $x=1$: the critical points are $(0,0)$ and $(1,1)$.",
      "$f_{xx}=6x$, $f_{yy}=6y$, $f_{xy}=-3$, so $D=36xy-9$.",
      "At $(0,0)$: $D=-9<0$, a saddle point. At $(1,1)$: $D=27>0$ and $f_{xx}=6>0$, a local minimum with $f(1,1)=-1$.",
    ],
  },
  gap: {
    step: 0,
    title: "Did you find every critical point?",
    detail: "Dividing $x^4=x$ by $x$ assumes $x\\neq0$, so one solution of the system is lost.",
    prompt: "What happens to the equation $x^4=x$ when $x=0$?",
    revisit: "Critical points: solving the system without losing solutions",
  },
  repeatNote: "This is the same problem as in your last review. Your earlier explanation is below.",
  supported: [
    "Sets both partial derivatives to zero and finds every solution of the system.",
    "Computes the second partial derivatives and $D$.",
    "Applies the second derivative test to each critical point.",
  ],
};
