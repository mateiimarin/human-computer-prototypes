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

/** Opens the exercises page. */
async function openApp(page: Page) {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Exercises", { timeout: 15000 });
}

/** Switches the course selector on the exercises page. */
async function selectCourse(page: Page, course: string) {
  await page.getByRole("combobox", { name: "Select course" }).click();
  await page.getByRole("option", { name: course }).click();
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
  await expect(page.getByTestId("solution-editor")).toBeVisible();
}

/** Opens the hint settings from the progress chip in the header. */
async function openHintSettings(page: Page) {
  await page.getByTestId("progress-chip").click();
  await page.getByRole("button", { name: "Change hints" }).click();
}

/** Asks for the next hint in the chat. */
async function askForHint(page: Page) {
  await page.locator("#tutor-input").fill("hint");
  await page.locator("#tutor-input").press("Enter");
}

/** Clicks into the paragraph directly after step `stepIndex`'s heading and types `text`. */
async function writeInStep(page: Page, stepIndex: number, text: string, clearFirst = false) {
  const stepParagraph = page.locator(`#attempt-step-${stepIndex} + p, #attempt-step-${stepIndex} ~ p`).first();
  // Walk to the first <p> immediately following the step heading (skipping non-editable decoration divs)
  const target = page.locator(`[data-testid="solution-editor"]`).evaluate((editor, idx) => {
    const heading = editor.querySelector(`#attempt-step-${idx}`);
    if (!heading) return -1;
    let el = heading.nextElementSibling;
    while (el && el.tagName !== "P") el = el.nextElementSibling;
    if (!el) return -1;
    const paragraphs = [...editor.querySelectorAll(":scope > p")];
    return paragraphs.indexOf(el);
  }, stepIndex);
  const pIndex = await target;
  const loc = pIndex >= 0 ? page.locator('[data-testid="solution-editor"] > p').nth(pIndex) : stepParagraph;
  await loc.click();
  if (clearFirst) {
    await loc.click({ clickCount: 3 });
    await page.keyboard.press("Backspace");
  }
  await page.keyboard.type(text);
}

async function fillAttempt(page: Page) {
  const steps = [
    "For n=1, T(1)=1, so the base case holds.",
    "Assume T(k+1)=(k+1)^2 for an integer k>=1.",
    "From the recurrence, T(k+1)=T(k)+2(k+1)-1.",
  ];
  for (const [i, text] of steps.entries()) {
    await writeInStep(page, i, text);
  }
}

test("opens on course-filtered exercises grouped by chapter, and switches courses cleanly", async ({ page }) => {
  await openApp(page);
  // Default course: Data Structures & Algorithms with concept sections
  await expect(page.getByRole("heading", { name: "Arrays" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Dynamic programming" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Sorting" })).toBeVisible();
  for (const t of ["Why find_max is correct", "Correctness of binary search", "Climbing stairs recurrence", "The invariant of insertion sort"])
    await expect(page.getByRole("link", { name: new RegExp(t) })).toBeVisible();

  // Switch to Discrete Mathematics
  await selectCourse(page, "Discrete Mathematics");
  await expect(page.getByRole("heading", { name: "Induction" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Number theory" })).toBeVisible();
  for (const t of ["A recurrence proof", "Divisibility by 3", "Irrationality of √2"])
    await expect(page.getByRole("link", { name: new RegExp(t) })).toBeVisible();
});

test("an exercise can be opened from the list, and leads back to it", async ({ page }) => {
  await openApp(page);
  await selectCourse(page, "Discrete Mathematics");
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

test("sidebar switches cleanly between Tutor, Timeline, and Notes tabs", async ({ page }) => {
  await openApp(page);
  await setup(page);
  await writeInStep(page, 0, "For n = 1, T(1) = 1.");

  // Switch to Timeline tab and confirm written step appears
  await page.getByRole("tab", { name: /Timeline/ }).click();
  await expect(page.getByRole("tabpanel", { name: /Timeline/ })).toBeVisible();
  await expect(page.getByRole("tabpanel", { name: /Timeline/ }).getByText("Base case")).toBeVisible();

  // Switch to Notes tab and type personal scratch notes
  await page.getByRole("tab", { name: /Notes/ }).click();
  await expect(page.locator("#sidebar-notes")).toBeVisible();
  await page.locator("#sidebar-notes").fill("Remember to check $n=1$ edge case.");
  await expect(page.getByText("Preview")).toBeVisible();

  // Switch back to Tutor tab
  await page.getByRole("tab", { name: /Tutor/ }).click();
  await expect(page.locator("#tutor-input")).toBeVisible();
});

test("Notion solution sheet renders inline math and supports slash commands", async ({ page }) => {
  await openApp(page);
  await setup(page);

  // Typing $n^2$ auto-converts into a rendered KaTeX inline math node
  await writeInStep(page, 0, "Check $T(1)=1^2$ holds.");
  await expect(page.locator('[data-testid="solution-editor"] .katex')).toBeVisible();

  // Typing / opens the slash command menu and inserts a code block
  await page.keyboard.press("Enter");
  await page.keyboard.type("/code");
  await expect(page.getByRole("listbox", { name: "Insert block" })).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page.locator('[data-testid="solution-editor"] pre code')).toBeVisible();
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

  await writeInStep(page, 1, "Assume T(k)=k^2 for a fixed integer k>=1.", true);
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
  await writeInStep(page, 0, "For n = 1 the claim holds.");
  await page.getByRole("button", { name: "Session menu" }).click();
  await page.getByRole("menuitem", { name: "Start over" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Start over" }).click();
  await page.waitForURL("**/task/t1");
  await page.getByRole("link", { name: "Exercises", exact: true }).click();
  await page.waitForURL((u) => u.pathname === "/");
  await expect(page.getByRole("link", { name: /A recurrence proof/ })).toContainText("Start");
});

test("leaving goes to the list, a started exercise continues where it was, a refresh resets everything", async ({ page }) => {
  await openApp(page);
  await setup(page);
  await writeInStep(page, 0, "For n = 1 the claim holds.");
  await page.getByRole("button", { name: /Leave this exercise/ }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Exercises");
  await page.getByRole("link", { name: /A recurrence proof/ }).click();
  await page.waitForURL("**/work");
  await expect(page.getByTestId("solution-editor")).toContainText("For n = 1 the claim holds.");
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
  await expect(page.getByTestId("progress-chip")).toHaveAccessibleName(/3 of 3 hints left/);
  await writeInStep(page, 0, "For n=1, T(1)=1.");
  await askForHint(page);
  await expect(page.getByTestId("progress-chip")).toHaveAccessibleName(/2 of 3 hints left/);
  await expect(page.getByText("To unlock hint 2: What will you try with this hint?")).toBeVisible();

  // Asking again before answering repeats the question and does not use a hint
  await page.locator("#tutor-input").fill("give me another hint");
  await page.keyboard.press("Enter");
  await expect(page.getByText(/Answer this first to unlock hint 2/)).toBeVisible();
  await expect(page.getByTestId("progress-chip")).toHaveAccessibleName(/2 of 3 hints left/);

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
  await expect(page.getByTestId("progress-chip")).toHaveAccessibleName(/1 of 3 hints left/);

  await page.locator("#tutor-input").fill("just give me the answer");
  await page.keyboard.press("Enter");
  await expect(page.getByText(/I won't give the full answer/).first()).toBeVisible();
});

test("more hints need a pause and can be cancelled; fewer apply at once", async ({ page }) => {
  test.setTimeout(60000);
  await openApp(page);
  await setup(page, 0);
  await openHintSettings(page);
  await page.getByRole("slider").press("ArrowRight");
  await page.getByRole("button", { name: "Start the pause" }).click();
  await expect(page.getByRole("button", { name: /Apply in/ })).toBeDisabled();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("button", { name: /No hints/ }).first()).toBeVisible();

  // Raising then applying after the pause
  await openHintSettings(page);
  await page.getByRole("slider").press("ArrowRight");
  await page.getByRole("button", { name: "Start the pause" }).click();
  await expect(page.getByRole("button", { name: "Apply change" })).toBeEnabled({ timeout: 25000 });
  await page.getByRole("button", { name: "Apply change" }).click();
  await expect(page.getByTestId("progress-chip")).toHaveAccessibleName(/1 of 1 hint left/);

  // Lowering applies without a pause
  await openHintSettings(page);
  await page.getByRole("slider").press("Home");
  await page.getByRole("button", { name: "Apply change" }).click();
  await expect(page.getByRole("button", { name: /No hints/ }).first()).toBeVisible();
});

test("a quick action is tied to a step and sends the student back to the attempt", async ({ page }) => {
  await openApp(page);
  await setup(page);
  await writeInStep(page, 1, "Assume T(k)=k^2.");
  await page.getByRole("button", { name: /Check step/ }).click();
  await expect(page.getByRole("tabpanel", { name: "Tutor" }).getByText("Check my step 2.")).toBeVisible();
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
  await expect(page.locator(".sheet-step-hint").first()).toContainText("into the claim");
  await expect(page.getByText("What is the smallest value of n you need to check?").first()).toBeVisible();
});

test("a blank start leaves the step hints off", async ({ page }) => {
  await openApp(page);
  await setup(page);
  await expect(page.getByRole("switch", { name: "Show step hints" })).not.toBeChecked();
});
