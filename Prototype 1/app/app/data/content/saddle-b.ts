import type { TaskContent } from "../types";
import { classificationSteps, secondDerivativeTest } from "./critical-points";

/** Variant B's exercise. Same method and difficulty as variant A's, different function and answer. */
export const saddleB: TaskContent = {
  taskId: "saddle-b",
  statement:
    "Find all critical points of $f(x,y)=x^3-12xy+8y^3$ and classify each one as a local minimum, a local maximum or a saddle point.",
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
    explanation: "I divided $x^4=8x$ by $x$, which assumes $x\\neq0$, so I lost the critical point at $x=0$.",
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
      "$f_x=3x^2-12y=0$ and $f_y=-12x+24y^2=0$, so $y=x^2/4$ and $x=2y^2=x^4/8$.\nDividing by $x$ gives $x^3=8$, so $x=2$. The critical point is $(2,1)$.",
      "$f_{xx}=6x$, $f_{yy}=48y$, $f_{xy}=-12$, so $D=288xy-144$.",
      "At $(2,1)$: $D=432>0$ and $f_{xx}=12>0$, so it is a local minimum.",
    ],
    repeat: [
      "$f_x=3x^2-12y$, $f_y=-12x+24y^2$. With $y=x^2/4$ I get $x^3=8$, so the only critical point is $(2,1)$.",
      "$f_{xx}=6x$, $f_{yy}=48y$, $f_{xy}=-12$, so $D=288xy-144$.",
      "At $(2,1)$: $D=432>0$ and $f_{xx}>0$, a local minimum.",
    ],
    clear: [
      "$f_x=3x^2-12y=0$ and $f_y=-12x+24y^2=0$, so $y=x^2/4$ and $x=x^4/8$, i.e. $x(x^3-8)=0$.\nSo $x=0$ or $x=2$: the critical points are $(0,0)$ and $(2,1)$.",
      "$f_{xx}=6x$, $f_{yy}=48y$, $f_{xy}=-12$, so $D=288xy-144$.",
      "At $(0,0)$: $D=-144<0$, a saddle point. At $(2,1)$: $D=432>0$ and $f_{xx}=12>0$, a local minimum with $f(2,1)=-8$.",
    ],
  },
  gap: {
    step: 0,
    title: "Did you find every critical point?",
    detail: "Dividing $x^4=8x$ by $x$ assumes $x\\neq0$, so one solution of the system is lost.",
    prompt: "What happens to the equation $x^4=8x$ when $x=0$?",
    revisit: "Critical points: solving the system without losing solutions",
  },
  repeatNote: "This is the same problem as in your last review. Your earlier explanation is below.",
  supported: [
    "Sets both partial derivatives to zero and finds every solution of the system.",
    "Computes the second partial derivatives and $D$.",
    "Applies the second derivative test to each critical point.",
  ],
};
