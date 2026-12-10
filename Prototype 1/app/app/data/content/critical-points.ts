import type { TaskContent } from "../types";

/**
 * What both study exercises share: the same three-step breakdown and the same test, so variants A and B differ
 * only in the function (and so in the answer), not in method or difficulty.
 */
export const secondDerivativeTest: string[] = [
  "Second derivative test: at a critical point, let $D=f_{xx}f_{yy}-(f_{xy})^2$.",
  "If $D>0$ and $f_{xx}>0$, it is a local minimum. If $D>0$ and $f_{xx}<0$, a local maximum. If $D<0$, a saddle point.",
];

export const classificationSteps: TaskContent["steps"] = [
  {
    label: "Critical points",
    scaffold: "Compute $f_x$ and $f_y$, set both to zero and solve the system.",
    placeholder: "Compute both partial derivatives, set them to zero and solve…",
  },
  {
    label: "Second derivatives",
    scaffold: "Compute $f_{xx}$, $f_{yy}$ and $f_{xy}$, and write $D$ as a function of $x$ and $y$.",
    placeholder: "Differentiate again and write down D…",
  },
  {
    label: "Classification",
    scaffold: "Evaluate $D$ (and $f_{xx}$ if needed) at each critical point and classify it.",
    placeholder: "Evaluate D at each critical point and say what kind it is…",
  },
];
