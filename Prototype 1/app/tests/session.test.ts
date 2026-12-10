import { describe, expect, it } from "vitest";
import { contents } from "../app/data/content";
import {
  advanceGate,
  answerQuestion,
  applyAiReview,
  currentGap,
  deliverHint,
  discardFailedReview,
  failReview,
  requestHint,
  shareByYou,
  askForHint,
  canRequestHint,
  hasPendingQuestion,
  hintCooldownLeft,
  applyPolicy,
  conceptStatus,
  contributionEntries,
  createSession,
  displayOrigin,
  explainIssue,
  hasOpenGap,
  isQuestion,
  isStale,
  loadSample,
  markExplainedBack,
  markRevised,
  nextOutcome,
  nextStepToTry,
  remainingHints,
  revealHint,
  submitReview,
  tutorReply,
} from "../app/domain/session";
import { parseVariant } from "../app/lib/variants";

const content = contents["saddle-a"]!;

describe("hints in the chat", () => {
  it("refuses a hint before anything is written, and explains why", () => {
    const s = createSession("saddle-a");
    expect(canRequestHint(s)).toBe(false);
    askForHint(s, content);
    expect(s.revealedHints).toEqual([]);
    expect(s.chat.at(-1)!.text).toMatch(/Write a first step/);
  });

  it("gives a hint, asks for a plan, then a recall answer, then unlocks the next hint", () => {
    const s = createSession("saddle-a");
    s.blocks[0] = "For n = 1, T(1) = 1.";
    askForHint(s, content);
    expect(s.revealedHints).toEqual([0]);
    expect(s.chat.map((m) => m.kind)).toEqual(["hint", "question"]);
    expect(hasPendingQuestion(s)).toBe(true);

    // Asking again while a question is open does not use a hint
    askForHint(s, content);
    expect(s.revealedHints).toEqual([0]);
    expect(s.chat.at(-1)!.text).toMatch(/Answer this first/);

    expect(answerQuestion(s, content, "  ")).toBe(false);
    expect(answerQuestion(s, content, "Check n = 1")).toBe(true);
    expect(s.chat.at(-1)!.text).toBe(content.gateQuestion);
    expect(answerQuestion(s, content, "It assumes k")).toBe(true);
    expect(hasPendingQuestion(s)).toBe(false);
    askForHint(s, content, Date.now() + 20_000);
    expect(s.revealedHints).toEqual([0, 1]);
  });

  it("makes the student wait 20 seconds after a hint before the next one", () => {
    const s = createSession("t1");
    s.blocks[0] = "For n = 1, T(1) = 1.";
    const t0 = Date.parse("2026-12-10T12:00:00Z");
    expect(hintCooldownLeft(s, t0)).toBe(0); // the first hint has no wait
    askForHint(s, content, t0);
    expect(s.revealedHints).toEqual([0]);
    expect(s.lastHintAt).toBe(new Date(t0).toISOString());
    answerQuestion(s, content, "Check n = 1", t0 + 1_000);
    answerQuestion(s, content, "It assumes k", t0 + 2_000);
    expect(s.chat.at(-1)!.text).toMatch(/once the countdown/);

    // 12.5 s in: refused, says how long is left, and nothing is used up or locked again
    askForHint(s, content, t0 + 12_500);
    expect(s.revealedHints).toEqual([0]);
    expect(s.chat.at(-1)).toMatchObject({ kind: "wait", text: expect.stringMatching(/Hint 2 will be ready in 8 seconds/) });
    expect(hintCooldownLeft(s, t0 + 12_500)).toBe(7_500);
    expect(hasPendingQuestion(s)).toBe(false);

    askForHint(s, content, t0 + 19_999);
    expect(s.revealedHints).toEqual([0]);
    expect(s.chat.at(-1)!.text).toMatch(/in 1 second\./);

    askForHint(s, content, t0 + 20_000);
    expect(s.revealedHints).toEqual([0, 1]);
    expect(s.lastHintAt).toBe(new Date(t0 + 20_000).toISOString());
  });

  it("starts the wait only once a hint is actually shown, and never locks on a bad clock", () => {
    const s = createSession("t1");
    s.blocks[0] = "For n = 1, T(1) = 1.";
    const t0 = Date.parse("2026-12-10T12:00:00Z");
    expect(requestHint(s, content, t0)).toBe(1); // asked, but the AI hasn't answered: no wait yet
    expect(s.lastHintAt).toBeNull();
    deliverHint(s, content, 1, "Look at what your hypothesis assumes.", t0 + 3_000);
    expect(hintCooldownLeft(s, t0 + 3_000)).toBe(20_000);
    expect(hintCooldownLeft(s, t0)).toBe(0); // clock went backwards
    s.lastHintAt = "not a date";
    expect(hintCooldownLeft(s, t0)).toBe(0);
  });

  it("explains that hints are off or used up instead of giving one", () => {
    const off = createSession("saddle-a");
    applyPolicy(off, 0);
    askForHint(off, content);
    expect(off.revealedHints).toEqual([]);
    expect(off.chat.at(-1)!.text).toMatch(/Hints are off/);
  });
});

describe("assistance boundaries", () => {
  it("does not reveal hints when none were chosen", () => {
    const s = createSession("saddle-a");
    applyPolicy(s, 0);
    expect(s.budget).toBe(0);
    expect(revealHint(s, content)).toBe(false);
  });

  it("charges only new hints and gates progression on a contribution", () => {
    const s = createSession("saddle-a");
    applyPolicy(s, 3);
    expect(revealHint(s, content)).toBe(true);
    expect(revealHint(s, content)).toBe(false);
    expect(advanceGate(s, "   ")).toBe(false);
    expect(advanceGate(s, "Use the previous case")).toBe(true);
    expect(revealHint(s, content)).toBe(false);
    expect(advanceGate(s, "The hypothesis is about k")).toBe(true);
    expect(revealHint(s, content)).toBe(true);
    expect(s.revealedHints).toEqual([0, 1]);
    expect(remainingHints(s)).toBe(1);
  });

  it("does not replenish consumption when lowering and raising assistance", () => {
    const s = createSession("saddle-a");
    revealHint(s, content);
    applyPolicy(s, 0);
    expect(s.budget).toBe(1); // a hint already used is never taken back
    applyPolicy(s, 5);
    expect(remainingHints(s)).toBe(4);
  });

  it("keeps the answer locked however it is asked", () => {
    expect(tutorReply(content, "just give me the answer", 0).locked).toBe(true);
    expect(tutorReply(content, "How do I use the recurrence?", 0).locked).toBe(false);
  });

  it("answers deterministically from the prepared script", () => {
    const a = tutorReply(content, "I'm stuck on the hypothesis", 0).text;
    const b = tutorReply(content, "I'm stuck on the hypothesis", 3).text;
    expect(a).toBe(b);
  });
});

describe("review loop", () => {
  it("refuses an empty submission", () => {
    expect(submitReview(createSession("saddle-a"))).toBe("empty");
  });

  it("detaches the submitted snapshot and marks edits as stale", () => {
    const s = createSession("saddle-a");
    loadSample(s, content);
    expect(submitReview(s)).toBe("ok");
    s.blocks[1] = "Assume $T(k)=k^2$.";
    expect(s.reviews[0]!.blocks[1]).not.toBe(s.blocks[1]);
    expect(isStale(s)).toBe(true);
    expect(submitReview(s)).toBe("ok");
    expect(s.reviews).toHaveLength(2);
  });

  it("does not resubmit unchanged work", () => {
    const s = createSession("saddle-a");
    loadSample(s, content);
    submitReview(s);
    expect(submitReview(s)).toBe("unchanged");
  });

  it("follows the prepared script for each scenario", () => {
    const s = createSession("saddle-a");
    s.scenario = "repeat";
    expect(nextOutcome(s)).toBe("issue");
    loadSample(s, content);
    submitReview(s);
    expect(nextOutcome(s)).toBe("repeat");
    s.blocks[0] += " ";
    submitReview(s);
    expect(nextOutcome(s)).toBe("clear");
  });

  it("requires a gap to exist before an explanation is recorded", () => {
    const s = createSession("saddle-a");
    loadSample(s, content);
    submitReview(s);
    expect(hasOpenGap(s)).toBe(true);
    expect(explainIssue(s, "  ")).toBe(false);
    expect(explainIssue(s, "It assumes the case it still has to prove.")).toBe(true);

    const clear = createSession("saddle-a");
    clear.scenario = "clear";
    loadSample(clear, content);
    submitReview(clear);
    expect(hasOpenGap(clear)).toBe(false);
    expect(explainIssue(clear, "Anything")).toBe(false);
  });
});

describe("contribution evidence", () => {
  it("only references help that was actually shown", () => {
    const s = createSession("saddle-a");
    expect(contributionEntries(s, content)).toHaveLength(0);
    applyPolicy(s, 3);
    revealHint(s, content);
    const entries = contributionEntries(s, content);
    expect(entries.filter((e) => e.origin === "supplied")).toHaveLength(1);
    expect(entries.some((e) => e.origin === "you")).toBe(false);
  });

  it("separates what you wrote from what you were prompted to write", () => {
    const s = createSession("saddle-a");
    s.blocks = ["Base case written", "", ""];
    s.exchanges.push({ question: "I'm stuck", reply: "What is the smallest value of n?" });
    const origins = contributionEntries(s, content).map((e) => e.origin);
    expect(origins).toContain("you");
    expect(origins).toContain("prompted");
  });
});

describe("fixtures", () => {
  it("provide matching content for every scripted task", () => {
    for (const c of Object.values(contents)) {
      expect(c.steps).toHaveLength(3);
      expect(c.hints.length).toBeGreaterThanOrEqual(5);
      expect(c.gap.step).toBeGreaterThanOrEqual(0);
      expect(c.gap.step).toBeLessThan(3);
      for (const scenario of ["issue", "repeat", "clear"] as const) expect(c.samples[scenario]).toHaveLength(3);
    }
  });
});

describe("help is tied to the attempt", () => {
  it("sends the student back to the step they chose, else the one the script names", () => {
    expect(tutorReply(content, "I'm lost", 0, 2).step).toBe(2);
    expect(tutorReply(content, "Is my classification right?", 0).step).toBe(2);
    expect(tutorReply(content, "just give me the answer", 0, 1)).toMatchObject({ locked: true, step: 1 });
  });

  it("falls back to the first empty step, then the flagged one", () => {
    const s = createSession("saddle-a");
    expect(nextStepToTry(s, content)).toBe(0);
    s.blocks = ["a", "", "c"];
    expect(nextStepToTry(s, content)).toBe(1);
    loadSample(s, content);
    submitReview(s);
    expect(nextStepToTry(s, content)).toBe(content.gap.step);
  });
});

describe("attribution corrections", () => {
  const c = { id: "x", origin: "prompted", title: "", evidence: "", step: null } as const;
  it("keeps the recorded origin until the student corrects it", () => {
    expect(displayOrigin(c, {})).toBe("prompted");
    expect(displayOrigin(c, { x: "mine" })).toBe("you");
    expect(displayOrigin(c, { x: "mixed" })).toBe("mixed");
    expect(displayOrigin(c, { x: "unsure" })).toBe("unclear");
  });

  it("labels a step revised after tutor feedback distinctly from one written outright", () => {
    const s = createSession("saddle-a");
    s.blocks[0] = "a";
    s.blocks[1] = "b";
    markRevised(s, 1);
    const entries = contributionEntries(s, content);
    expect(entries.find((e) => e.id === "step-0")!.origin).toBe("you");
    expect(entries.find((e) => e.id === "step-1")!.origin).toBe("revised");
  });
});

describe("blank start renders no scaffold (A5 regression)", () => {
  it("a blank-start session starts with scaffoldVisible off", () => {
    const blank = createSession("saddle-a", { budget: 3, start: "blank", starterGuidance: true });
    expect(blank.scaffoldVisible).toBe(false);
  });
  it("a scaffold-start session starts with scaffoldVisible on", () => {
    const scaffold = createSession("saddle-a", { budget: 3, start: "scaffold", starterGuidance: true });
    expect(scaffold.scaffoldVisible).toBe(true);
  });
});

describe("concepts: demonstrated vs. assisted (B1/B2)", () => {
  it("is not-attempted while empty, demonstrated once written without help", () => {
    const s = createSession("saddle-a");
    expect(conceptStatus(s, content, 0)).toBe("not-attempted");
    s.blocks[0] = "a";
    expect(conceptStatus(s, content, 0)).toBe("demonstrated");
  });

  it("is assisted once a hint was used anywhere in the exercise", () => {
    const s = createSession("saddle-a");
    s.blocks[0] = "a";
    applyPolicy(s, 3);
    revealHint(s, content);
    expect(conceptStatus(s, content, 0)).toBe("assisted");
  });

  it("promotes assisted concepts to demonstrated after Explain it back, except an unresolved gap", () => {
    const s = createSession("saddle-a");
    s.scenario = "issue";
    loadSample(s, content);
    applyPolicy(s, 3);
    revealHint(s, content);
    submitReview(s); // outcome "issue": leaves content.gap.step open
    expect(conceptStatus(s, content, content.gap.step)).toBe("assisted");
    markExplainedBack(s);
    expect(conceptStatus(s, content, content.gap.step)).toBe("assisted"); // still open, so still assisted
    const other = content.gap.step === 0 ? 1 : 0;
    expect(conceptStatus(s, content, other)).toBe("demonstrated");
  });
});

describe("explain it back feedback (B4)", () => {
  it("keeps the AI's feedback with the explanation", () => {
    const s = createSession("saddle-a");
    const feedback = { covered: ["Sets both partial derivatives to zero."], gap: { title: "How is each point classified?", detail: "The test is not mentioned." } };
    markExplainedBack(s, feedback);
    expect(s.explainedBack).toBe(true);
    expect(s.explainBackSubmittedAt).not.toBeNull();
    expect(s.explainBackFeedback).toEqual(feedback);
  });
});

describe("questions while an unlock question is open", () => {
  it("tells a question for the tutor from an answer", () => {
    expect(isQuestion("What is a critical point?")).toBe(true);
    expect(isQuestion("what does D mean ?  ")).toBe(true);
    expect(isQuestion("I will substitute y into the other equation")).toBe(false);
  });
});

describe("AI-written hints", () => {
  it("charges a hint only once its text has arrived", () => {
    const s = createSession("saddle-a");
    s.blocks[0] = "For n = 1, T(1) = 1.";
    const n = requestHint(s, content);
    expect(n).toBe(1);
    expect(s.chat).toEqual([]); // nothing shown until the text arrives
    expect(s.revealedHints).toEqual([]); // and nothing used up: a failed AI call costs no hint
    expect(requestHint(s, content)).toBe(1);
    deliverHint(s, content, n!, "Look at what your hypothesis assumes.");
    expect(s.revealedHints).toEqual([0]);
    expect(s.chat.map((m) => m.kind)).toEqual(["hint", "question"]);
    expect(contributionEntries(s, content).find((c) => c.id === "hint-0")!.evidence).toBe("Look at what your hypothesis assumes.");
  });

  it("says why not, and unlocks nothing, when a hint isn't allowed", () => {
    const s = createSession("saddle-a");
    expect(requestHint(s, content)).toBeNull();
    expect(s.revealedHints).toEqual([]);
    expect(s.chat.at(-1)!.text).toMatch(/Write a first step/);
  });
});

describe("AI review", () => {
  const gap = { step: 2, title: "Does step 3 use the hypothesis?", detail: "It never uses it.", prompt: "Where could it?", revisit: "Induction step: use the hypothesis" };

  it("replaces the prepared problem with the AI's", () => {
    const s = createSession("saddle-a");
    s.blocks = [...content.samples.issue];
    submitReview(s);
    s.reviews[0]!.pending = true;
    expect(hasOpenGap(s)).toBe(false); // not decided while pending
    applyAiReview(s, content, 1, { outcome: "issue", gap, supported: ["a", "b", ""] });
    expect(hasOpenGap(s)).toBe(true);
    expect(currentGap(s, content)).toEqual(gap);
    expect(nextStepToTry(s, content)).toBe(2);
  });

  it("calls the same problem in the same step twice a repeat, and a clean attempt clear", () => {
    const s = createSession("saddle-a");
    s.blocks = [...content.samples.issue];
    submitReview(s);
    applyAiReview(s, content, 1, { outcome: "issue", gap, supported: [] });
    s.blocks[2] = "changed";
    submitReview(s);
    applyAiReview(s, content, 2, { outcome: "issue", gap, supported: [] });
    expect(s.reviews[1]!.outcome).toBe("repeat");
    s.blocks[2] = "fixed";
    submitReview(s);
    applyAiReview(s, content, 3, { outcome: "clear", gap: null, supported: [] });
    expect(hasOpenGap(s)).toBe(false);
  });

  it("records a failed review, which can be discarded so the same attempt is submitted again", () => {
    const s = createSession("saddle-a");
    s.blocks = [...content.samples.issue];
    submitReview(s);
    s.reviews[0]!.pending = true;
    failReview(s, 1, "No key");
    expect(s.reviews[0]!.error).toBe("No key");
    expect(hasOpenGap(s)).toBe(false);
    expect(discardFailedReview(s)).toBe(true);
    expect(s.reviews).toEqual([]);
    expect(submitReview(s)).toBe("ok");
    expect(discardFailedReview(s)).toBe(false); // only failed ones go
  });
});

describe("% done by me", () => {
  it("is empty with nothing to count, then the share of entries from the student", () => {
    const s = createSession("saddle-a");
    expect(shareByYou(s, content)).toBeNull();
    s.blocks[0] = "mine";
    expect(shareByYou(s, content)).toBe(100);
    s.exchanges.push({ question: "q", reply: "r" });
    expect(shareByYou(s, content)).toBe(50);
    applyPolicy(s, 4); // setting changes don't count
    expect(shareByYou(s, content)).toBe(50);
  });
});

describe("A/B variants", () => {
  it("accepts a and b in any case, and nothing else", () => {
    expect(parseVariant("B")).toBe("b");
    expect(parseVariant(["a"])).toBe("a");
    expect(parseVariant("c")).toBeNull();
    expect(parseVariant(undefined)).toBeNull();
  });
});
