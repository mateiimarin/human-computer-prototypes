import { expect, test, type Page } from "@playwright/test";

/**
 * The AI endpoints are mocked, so the journeys don't need an API key: hints and tutor replies are fixed text, and
 * reviews find the prepared problem first and nothing after that.
 */
test.beforeEach(async ({ page }) => {
  let reviews = 0;
  await page.route("**/api/ai/**", async (route) => {
    const url = route.request().url();
    if (url.endsWith("/hint")) return route.fulfill({ json: { text: "Start with the smallest allowed value." } });
    if (url.endsWith("/tutor")) {
      const body = route.request().postDataJSON() as { message?: string };
      const locked = /answer|solution/i.test(body.message ?? "");
      return route.fulfill({ json: { text: locked ? "I won't give the full answer. Which step do you want to try next?" : "Which case are you assuming?", step: 1, locked } });
    }
    if (url.endsWith("/review")) {
      reviews++;
      if (reviews === 1)
        return route.fulfill({
          json: {
            outcome: "issue",
            gap: { step: 1, title: "What can you safely assume?", detail: "The hypothesis states the case you still have to prove.", prompt: "Which case may you assume?", revisit: "Induction hypothesis" },
            supported: ["Checked n = 1.", "", ""],
          },
        });
      return route.fulfill({ json: { outcome: "clear", gap: null, supported: ["Checked n = 1.", "Assumes the claim for k.", "Uses the recurrence."] } });
    }
    return route.fulfill({ status: 404, json: { error: "Not mocked" } });
  });
});

/** Opens the list of exercises. */
async function openApp(page: Page) {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Exercises");
}
/** Opens exercise 1 and starts working. Set-up defaults to 3 hints; pass 0 to choose none. */
async function setup(page: Page, hints = 3) {
  await page.goto("/task/t1");
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await page.waitForURL("**/setup");
  if (hints === 0) await page.getByRole("slider").press("Home");
  // One page per question, then the plan
  for (let i = 0; i < 3; i++) await page.getByRole("button", { name: /Continue/ }).click();
  await page.getByRole("button", { name: /Start working/ }).click();
  await page.waitForURL("**/work");
}

/** Asks for the next hint in the chat (the optimized layout has no hint button). */
async function askForHint(page: Page) {
  await page.locator("#tutor-input").fill("hint");
  await page.locator("#tutor-input").press("Enter");
}

async function fillAttempt(page: Page) {
  const steps = [
    "For $n=1$, $T(1)=1=1^2$, so the base case holds.",
    "Assume $T(k+1)=(k+1)^2$ for an integer $k\\geq1$.",
    "From the recurrence, $T(k+1)=T(k)+2(k+1)-1$.",
  ];
  for (const [i, text] of steps.entries()) await page.locator(`#attempt-${i}`).fill(text);
}

test("opens on the list of exercises", async ({ page }) => {
  await openApp(page);
  for (const t of ["A recurrence proof", "Divisibility by 3", "Why find_max is correct", "The invariant of insertion sort"])
    await expect(page.getByRole("link", { name: new RegExp(t) })).toBeVisible();
});

test("an exercise can be opened from the list, and leads back to it", async ({ page }) => {
  await openApp(page);
  await page.getByRole("link", { name: /Divisibility by 3/ }).click();
  await page.waitForURL("**/task/t2");
  await page.getByRole("link", { name: "Exercises" }).click();
  await page.waitForURL((u) => u.pathname === "/");
  await page.goto("/task/nope");
  await page.waitForURL((u) => u.pathname === "/");
});

test("there is no study scaffolding: no welcome screen, end screen or variants", async ({ page }) => {
  await page.goto("/done");
  await expect(page.getByText("Page not found", { exact: false }).first()).toBeVisible();
  await page.goto("/?variant=b");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Exercises");
});

test("set-up asks one question per page, then shows a plan that follows the choices", async ({ page }) => {
  await page.goto("/task/t1");
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await page.waitForURL("**/setup");
  const next = page.getByRole("button", { name: /Continue/ });
  await expect(page.getByText("Question 1 of 3")).toBeVisible();
  await expect(page.getByText("Balanced.")).toBeVisible();
  await page.getByRole("slider").press("ArrowRight");
  await expect(page.getByText("Extra support.")).toBeVisible();
  await page.getByRole("slider").press("Home");
  await expect(page.getByText("Questions only.")).toBeVisible();
  await next.click();
  await expect(page.getByRole("heading", { name: "Should the tutor speak first?" })).toBeVisible();
  await next.click();
  await expect(page.getByRole("heading", { name: "How do you want to begin?" })).toBeVisible();
  // Guided steps without hints is a conflict that has to be resolved, not silently changed
  await page.locator("#start-scaffold").click({ force: true });
  await expect(page.getByText("Guided steps need hints")).toBeVisible();
  await expect(next).toBeDisabled();
  await page.getByRole("button", { name: /Allow 3 hints/ }).click();
  await expect(next).toBeEnabled();
  await next.click();
  await expect(page.getByText("Ready to start")).toBeVisible();
  await expect(page.getByText("Up to 3 hints")).toBeVisible();
  await expect(page.getByText("Guided steps", { exact: true })).toBeVisible();
  // Browser back and the plan's Change links both return to a question, with the answers kept
  await page.goBack();
  await expect(page.getByRole("heading", { name: "How do you want to begin?" })).toBeVisible();
  await expect(page.locator("#start-scaffold")).toHaveAttribute("data-state", "checked");
  await next.click();
  await page.getByRole("button", { name: "Change: How many hints do you want?" }).click();
  await expect(page.getByText("Question 1 of 3")).toBeVisible();
  await expect(page.getByRole("slider")).toHaveAttribute("aria-valuenow", "3");
});

test("independent attempt: review, revise, reflect and finish", async ({ page }) => {
  await openApp(page);
  await setup(page);
  await fillAttempt(page);
  await page.getByRole("button", { name: /Review my attempt/ }).click();
  await expect(page.getByRole("heading", { name: "One step needs another look" })).toBeVisible({ timeout: 15000 });

  // The explanation comes before the guided revision
  await expect(page.getByRole("button", { name: /Revise step 2/ })).toBeDisabled();
  await page.getByLabel("Why does this step fail?").fill("The hypothesis covers k+1, which I still have to show.");
  await page.getByRole("button", { name: /Revise step 2/ }).click();
  await page.waitForURL("**/work");

  await page.locator("#attempt-1").fill("Assume $T(k)=k^2$ for a fixed integer $k\\geq1$.");
  await expect(page.getByText(/Revising after review 1/)).toBeVisible();
  await page.getByRole("button", { name: /Review my attempt/ }).click();
  await expect(page.getByRole("heading", { name: "No issues found" })).toBeVisible({ timeout: 15000 });
  await page.getByRole("button", { name: /Continue to reflection/ }).click();
  await expect(page.getByRole("heading", { name: "Who thought it?" })).toBeVisible();

  await page.getByRole("button", { name: "Finish", exact: true }).click();
  await page.waitForURL((u) => u.pathname === "/");
  await expect(page.getByRole("link", { name: /A recurrence proof/ })).toContainText("View reflection");

  // A finished exercise opens its reflection and can be reopened
  await page.getByRole("link", { name: /A recurrence proof/ }).click();
  await page.waitForURL("**/reflect");
  await expect(page.getByRole("heading", { name: "Who thought it?" })).toBeVisible();
  await page.getByRole("button", { name: "Reopen exercise" }).click();
  await page.waitForURL("**/work");
});

test("start over removes the session after a confirmation", async ({ page }) => {
  await openApp(page);
  await setup(page);
  await page.locator("#attempt-0").fill("For n = 1 the claim holds.");
  await page.getByRole("button", { name: "Session menu" }).click();
  await page.getByRole("menuitem", { name: "Start over" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Start over" }).click();
  await page.waitForURL("**/task/t1");
  await page.goto("/");
  await expect(page.getByRole("link", { name: /A recurrence proof/ })).toContainText("Start");
});

test("leaving goes to the list, a started exercise continues where it was, a refresh resets everything", async ({ page }) => {
  await openApp(page);
  await setup(page);
  await page.locator("#attempt-0").fill("For n = 1 the claim holds.");
  await page.getByRole("button", { name: /Leave this exercise/ }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Exercises");
  await page.getByRole("link", { name: /A recurrence proof/ }).click();
  await page.waitForURL("**/work");
  await expect(page.locator("#attempt-0")).toHaveValue("For n = 1 the claim holds.");
  await page.reload();
  await page.waitForURL("**/setup");
  await expect(page.getByText("Question 1 of 3")).toBeVisible();
});

test("empty review explains what is needed", async ({ page }) => {
  await openApp(page);
  await setup(page);
  await page.getByRole("button", { name: /Review my attempt/ }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Write at least one step" })).toBeVisible();
});

test("hints come from the chat, one question unlocks the next, answers stay locked", async ({ page }) => {
  await openApp(page);
  await setup(page);
  await expect(page.getByText("3 of 3 hints left").first()).toBeVisible();
  await page.locator("#attempt-0").fill("For $n=1$, $T(1)=1$.");
  await askForHint(page);
  await expect(page.getByText("2 of 3 hints left").first()).toBeVisible();
  await expect(page.getByText("To unlock hint 2: What will you try with this hint?")).toBeVisible();

  // Asking again before answering repeats the question and does not use a hint
  await page.locator("#tutor-input").fill("give me another hint");
  await page.keyboard.press("Enter");
  await expect(page.getByText(/Answer this first to unlock hint 2/)).toBeVisible();
  await expect(page.getByText("2 of 3 hints left").first()).toBeVisible();

  // The two answers are typed into the same chat bar
  await expect(page.getByRole("button", { name: "Send to tutor" })).toBeEnabled();
  await page.locator("#tutor-input").fill("Check the smallest case.");
  await page.keyboard.press("Enter");
  await expect(page.getByText(/Without rereading/)).toBeVisible();
  await page.locator("#tutor-input").fill("The recurrence links the next case to this one.");
  await page.keyboard.press("Enter");
  await expect(page.getByText("Hint 2 is unlocked")).toBeVisible();

  await page.locator("#tutor-input").fill("hint please");
  await page.keyboard.press("Enter");
  await expect(page.getByText("1 of 3 hints left").first()).toBeVisible();

  await page.locator("#tutor-input").fill("just give me the answer");
  await page.keyboard.press("Enter");
  await expect(page.getByText(/I won't give the full answer/).first()).toBeVisible();
});

test("more hints need a pause and can be cancelled; fewer apply at once", async ({ page }) => {
  test.setTimeout(60000);
  await openApp(page);
  await setup(page, 0);
  await page.getByRole("button", { name: /Change hints/ }).first().click();
  await page.getByRole("slider").press("ArrowRight");
  await page.getByRole("button", { name: "Start the pause" }).click();
  await expect(page.getByRole("button", { name: /Apply in/ })).toBeDisabled();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("button", { name: /No hints/ }).first()).toBeVisible();

  // Raising then applying after the pause
  await page.getByRole("button", { name: /Change hints/ }).first().click();
  await page.getByRole("slider").press("ArrowRight");
  await page.getByRole("button", { name: "Start the pause" }).click();
  await expect(page.getByRole("button", { name: "Apply change" })).toBeEnabled({ timeout: 25000 });
  await page.getByRole("button", { name: "Apply change" }).click();
  await expect(page.getByText("1 of 1 hint left").first()).toBeVisible();

  // Lowering applies without a pause
  await page.getByRole("button", { name: /Change hints/ }).first().click();
  await page.getByRole("slider").press("Home");
  await page.getByRole("button", { name: "Apply change" }).click();
  await expect(page.getByRole("button", { name: /No hints/ }).first()).toBeVisible();
});

test("a quick action is tied to a step and sends the student back to the attempt", async ({ page }) => {
  await openApp(page);
  await setup(page);
  await page.locator("#attempt-1").fill("Assume $T(k)=k^2$.");
  await page.getByRole("button", { name: /Check my step/ }).click();
  await expect(page.getByText("Check my step 2.")).toBeVisible();
});

test("revision keeps the feedback and the student's explanation beside the step", async ({ page }) => {
  await openApp(page);
  await setup(page);
  await fillAttempt(page);
  await page.getByRole("button", { name: /Review my attempt/ }).click();
  await expect(page.getByRole("heading", { name: "One step needs another look" })).toBeVisible({ timeout: 15000 });
  await page.getByLabel("Why does this step fail?").fill("It assumes the case I still have to show.");
  await page.getByRole("button", { name: /Revise step 2/ }).click();
  await page.waitForURL("**/work");
  await expect(page.getByText("What can you safely assume?")).toBeVisible();
  await expect(page.getByText(/You explained: .It assumes the case/)).toBeVisible();
});

test("an attribution label can be corrected from the reflection", async ({ page }) => {
  await openApp(page);
  await setup(page);
  await fillAttempt(page);
  await page.getByRole("button", { name: /Review my attempt/ }).click();
  await page.getByRole("button", { name: "Finish anyway" }).click({ timeout: 15000 });
  await page.getByRole("alertdialog").getByRole("button", { name: "Continue to reflection" }).click();
  await page.getByRole("button", { name: "Not quite right?" }).first().click({ force: true });
  await page.getByRole("menuitem", { name: /A mix of mine/ }).click();
  await expect(page.getByText(/You marked this as/)).toBeVisible();
  await expect(page.getByText("Mixed or not sure")).toBeVisible();
});

test("the set-up choices are the starting state: step hints on, and the tutor's starter question shown", async ({ page }) => {
  await page.goto("/task/t1");
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await page.waitForURL("**/setup");
  const next = page.getByRole("button", { name: /Continue/ });
  await next.click(); // hints
  await next.click(); // starter question: default is "Show me a starter question"
  await page.locator("#start-scaffold").click({ force: true });
  await next.click();
  await page.getByRole("button", { name: /Start working/ }).click();
  await page.waitForURL("**/work");
  await expect(page.getByRole("switch", { name: "Show step hints" })).toBeChecked();
  await expect(page.getByText("What is the smallest value of n you need to check?").first()).toBeVisible();
});

test("a blank start leaves the step hints off", async ({ page }) => {
  await openApp(page);
  await setup(page);
  await expect(page.getByRole("switch", { name: "Show step hints" })).not.toBeChecked();
});
