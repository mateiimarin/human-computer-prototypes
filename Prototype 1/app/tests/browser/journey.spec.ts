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

/** Opens the welcome screen and starts the study. */
async function openApp(page: Page) {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Welcome, and thank you for taking part.");
  await page.getByRole("button", { name: /Start the study/ }).click();
  await page.waitForURL("**/task/*");
}
/** Starts working on the study's exercise. Set-up defaults to 3 hints; pass 0 to choose none. */
async function setup(page: Page, hints = 3) {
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
    "$f'(x)=2x-6$.",
    "$2x-6=0$ gives $x=3$.",
    "$f''=2>0$, a minimum. $f(3)=-4$.",
  ];
  for (const [i, text] of steps.entries()) await page.locator(`#attempt-${i}`).fill(text);
}

test("the exercise opens only from the welcome screen, which explains the study", async ({ page }) => {
  await page.goto("/task/saddle-a/work");
  await page.waitForURL((u) => u.pathname === "/");
  await expect(page.getByText("How it works")).toBeVisible();
  await expect(page.getByText("Send your data", { exact: true })).toBeVisible();
  await expect(page.getByText("About this prototype")).toHaveCount(0);
  await page.goto("/done");
  await page.waitForURL((u) => u.pathname === "/");
});

test("the end screen offers the data as JSON, and the study can't be reopened afterwards", async ({ page }) => {
  await openApp(page);
  await setup(page);
  await page.locator("#attempt-0").fill("For n = 1 the claim holds.");
  await askForHint(page);
  await expect(page.getByLabel("Chat with the tutor").getByText("Hint 1", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Session menu" }).click();
  await page.getByRole("menuitem", { name: /End the study/ }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "End the study" }).click();
  await page.waitForURL("**/done");
  await expect(page.getByRole("heading", { name: "Thank you for taking part." })).toBeVisible();
  const code = await page.getByTestId("study-code").textContent();

  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: /Download file/ }).click()]);
  expect(download.suggestedFilename()).toMatch(new RegExp(`^attempt-first-study_A_${code}_\\d{4}-\\d{2}-\\d{2}\\.json$`));
  await page.getByRole("button", { name: "Show the data" }).click();
  const data = JSON.parse((await page.getByLabel("Your study data").textContent()) ?? "{}");
  expect(data.study_code).toBe(code);
  expect(data.summary.hints_used).toBe(1);
  expect(data.summary.finished_task).toBe(false);
  expect(data.summary.end_reason).toBe("ended-early");
  expect(data.summary.wrote_before_first_help).toBe(true);
  expect(data.final_attempt[0].text).toBe("For n = 1 the claim holds.");

  await page.goto("/task/saddle-a/work");
  await page.waitForURL("**/done");
  await page.getByRole("button", { name: /reset for the next participant/ }).click();
  await page.getByRole("button", { name: "Delete and reset" }).click();
  await page.waitForURL((u) => u.pathname === "/");
  await expect(page.getByRole("button", { name: /Start the study/ })).toBeVisible();
});

test("a reload keeps the participant's work", async ({ page }) => {
  await openApp(page);
  await setup(page);
  await page.locator("#attempt-0").fill("For n = 1 the claim holds.");
  await page.reload();
  await expect(page.locator("#attempt-0")).toHaveValue("For n = 1 the claim holds.");
});

test("set-up asks one question per page, then shows a plan that follows the choices", async ({ page }) => {
  await openApp(page);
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
  await expect(page.getByRole("heading", { name: "When you don't know how to start" })).toBeVisible();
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

  // Finishing ends the study
  await page.getByRole("button", { name: "Finish", exact: true }).click();
  await page.waitForURL("**/done");
  await page.getByRole("button", { name: "Show the data" }).click();
  const data = JSON.parse((await page.getByLabel("Your study data").textContent()) ?? "{}");
  expect(data.summary.finished_task).toBe(true);
  expect(data.summary.reviews_submitted).toBe(2);
  expect(data.summary.solved_per_last_review).toBe(true);
  expect(data.summary.explanations_of_mistakes).toBe(1);
});

test("leaving goes to the welcome screen, and the study continues where it was", async ({ page }) => {
  await openApp(page);
  await setup(page);
  await page.locator("#attempt-0").fill("For n = 1 the claim holds.");
  await page.getByRole("button", { name: /Leave this exercise/ }).click();
  await page.getByRole("button", { name: /Continue the study/ }).click();
  await page.waitForURL("**/work");
  await expect(page.locator("#attempt-0")).toHaveValue("For n = 1 the claim holds.");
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
  await page.locator("#attempt-0").fill("$f(x)=x^2-6x+5$, so $f'(x)=2x-6$.");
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
  await page.locator("#tutor-input").fill("Differentiate it.");
  await page.keyboard.press("Enter");
  await expect(page.getByText(/Without looking back/)).toBeVisible();
  await page.locator("#tutor-input").fill("The derivative is zero.");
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
  await page.locator("#attempt-1").fill("$2x-6=0$.");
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
  await page.getByRole("button", { name: /finish with this issue open/i }).click({ timeout: 15000 });
  await page.getByRole("alertdialog").getByRole("button", { name: "Continue to reflection" }).click();
  await page.getByRole("button", { name: "Not quite right?" }).first().click({ force: true });
  await page.getByRole("menuitem", { name: /A mix of mine/ }).click();
  await expect(page.getByText(/You marked this as/)).toBeVisible();
  await expect(page.getByText("Mixed or not sure")).toBeVisible();
});

test("the set-up choices are the starting state: step hints on, and the tutor's starter question shown", async ({ page }) => {
  await openApp(page);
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
  await expect(page.getByText("What has to be true of the derivative at a minimum?").first()).toBeVisible();
});

test("a blank start leaves the step hints off", async ({ page }) => {
  await openApp(page);
  await setup(page);
  await expect(page.getByRole("switch", { name: "Show step hints" })).not.toBeChecked();
});
