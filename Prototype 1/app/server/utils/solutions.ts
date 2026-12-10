/**
 * Worked solutions for the study exercises. Server-only: they are given to the AI so it can judge a student's work
 * accurately, and never sent to the browser.
 */
export const solutions: Record<string, string> = {
  "saddle-a": `f(x,y) = x^3 + y^3 - 3xy.
Step 1 (critical points): f_x = 3x^2 - 3y, f_y = 3y^2 - 3x. f_x = 0 gives y = x^2; then f_y = 0 gives x = y^2 = x^4, so x(x^3 - 1) = 0, i.e. x = 0 or x = 1 (the only real solutions). Critical points: (0,0) and (1,1). Exactly two.
Step 2 (second derivatives): f_xx = 6x, f_yy = 6y, f_xy = -3. D = f_xx f_yy - f_xy^2 = 36xy - 9.
Step 3 (classification): at (0,0), D = -9 < 0, so (0,0) is a saddle point (f(0,0) = 0). At (1,1), D = 27 > 0 and f_xx = 6 > 0, so (1,1) is a local minimum, with f(1,1) = -1. There is no local maximum.
Typical mistakes: dividing x^4 = x by x and losing (0,0); sign errors in f_xy; forgetting to square f_xy in D; classifying with f_xx alone when D < 0.`,
  "saddle-b": `f(x,y) = x^3 - 12xy + 8y^3.
Step 1 (critical points): f_x = 3x^2 - 12y, f_y = -12x + 24y^2. f_x = 0 gives y = x^2/4; then f_y = 0 gives x = 2y^2 = x^4/8, so x(x^3 - 8) = 0, i.e. x = 0 or x = 2 (the only real solutions). Critical points: (0,0) and (2,1). Exactly two.
Step 2 (second derivatives): f_xx = 6x, f_yy = 48y, f_xy = -12. D = f_xx f_yy - f_xy^2 = 288xy - 144.
Step 3 (classification): at (0,0), D = -144 < 0, so (0,0) is a saddle point (f(0,0) = 0). At (2,1), D = 432 > 0 and f_xx = 12 > 0, so (2,1) is a local minimum, with f(2,1) = -8. There is no local maximum.
Typical mistakes: dividing x^4 = 8x by x and losing (0,0); getting y = 1/2 or y = 4 at x = 2; sign errors in f_xy; forgetting to square f_xy in D; classifying with f_xx alone when D < 0.`,
};
