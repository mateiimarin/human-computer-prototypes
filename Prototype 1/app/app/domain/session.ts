import type {
  Blocks,
  ChatMessage,
  Confidence,
  ConceptStatus,
  Contribution,
  Defaults,
  Origin,
  Review,
  ReviewGap,
  Scenario,
  Session,
  TaskContent,
} from "~/data/types";
// Relative so the unit tests (plain Vitest, no Nuxt aliases) can load it
import { HINT_COOLDOWN_SECONDS } from "../data/exercises";

export const originLabels = {
  you: "You wrote",
  revised: "You revised, with tutor feedback",
  prompted: "Tutor asked",
  supplied: "Tutor gave a hint",
  setting: "Your change",
  mixed: "Mixed",
  unclear: "Not sure",
} as const;

/** How a student can correct a label in the reflection. */
export const relabelChoices = [
  { value: "mine", label: "I thought of this myself" },
  { value: "mixed", label: "A mix of mine and the tutor's" },
  { value: "unsure", label: "I'm not sure" },
] as const;

export type DisplayOrigin = keyof typeof originLabels;

/** The label shown for a contribution once the student's correction, if any, is applied. */
export function displayOrigin(c: Contribution, flags: Record<string, string>): DisplayOrigin {
  if (!(c.id in flags)) return c.origin;
  const v = flags[c.id];
  return v === "mine" ? "you" : v === "mixed" ? "mixed" : "unclear";
}

/** Prepared review outcomes per scenario, indexed by review number. */
const scripts: Record<Scenario, Scenario[]> = {
  issue: ["issue", "clear"],
  repeat: ["issue", "repeat", "clear"],
  clear: ["clear"],
};

export const scenarioLabels: Record<Scenario, string> = {
  issue: "A gap, then resolved",
  repeat: "The same gap twice",
  clear: "No issues found",
};

export function createSession(taskId: string, defaults?: Defaults): Session {
  return {
    taskId,
    phase: "setup",
    started: false,
    startedAt: new Date().toISOString(),
    budget: defaults?.budget ?? 3,
    start: defaults?.start ?? "blank",
    starterGuidance: defaults?.starterGuidance ?? true,
    blocks: ["", "", ""],
    revealedHints: [],
    lastHintAt: null,
    gate: "hint",
    gateResponses: [],
    exchanges: [],
    chat: [],
    policyHistory: [],
    reviews: [],
    scenario: "issue",
    flags: {},
    focusStep: null,
    openTutor: false,
    activeStep: null,
    hintTexts: [],
    tutorDraft: "",
    explainDraft: "",
    explainConfidenceDraft: null,
    seenReview: 0,
    finishedAt: null,
    revisedWithFeedback: [],
    scaffoldVisible: defaults?.start === "scaffold",
    notes: "",
    explainedBack: false,
    explainBackDraft: "",
    explainBackSubmittedAt: null,
  };
}

export function hasWork(s: Session) {
  return s.blocks.some((b) => b.trim());
}

/** A hint needs a first written step: "attempt first" is enforced by the gate, not just a preference. */
export function canRequestHint(s: Session) {
  return s.budget > 0 && remainingHints(s) > 0 && hasWork(s);
}

export function remainingHints(s: Session) {
  return Math.max(0, s.budget - s.revealedHints.length);
}

/** Milliseconds until the next hint may be shown; 0 once the wait after the last hint is over. */
export function hintCooldownLeft(s: Session, now = Date.now()) {
  if (!s.lastHintAt) return 0;
  const since = now - Date.parse(s.lastHintAt);
  // A clock set backwards (or a bad timestamp) must not lock hints for good
  if (!Number.isFinite(since) || since < 0) return 0;
  return Math.max(0, HINT_COOLDOWN_SECONDS * 1000 - since);
}

export function hintsLabel(budget: number) {
  return budget === 0 ? "No hints" : `${budget} ${budget === 1 ? "hint" : "hints"}`;
}

/** Change how many hints are allowed. Hints already used are never taken back. */
export function applyPolicy(s: Session, budget: number) {
  const next = Math.max(budget, s.revealedHints.length);
  if (next === s.budget) return;
  s.budget = next;
  s.policyHistory.push(next === 0 ? "Changed to no hints" : `Changed to ${hintsLabel(next)}`);
}

export function revealHint(s: Session, content: TaskContent): boolean {
  if (
    s.budget === 0 ||
    s.gate !== "hint" ||
    s.revealedHints.length >= s.budget ||
    s.revealedHints.length >= content.hints.length
  )
    return false;
  s.revealedHints.push(s.revealedHints.length);
  s.gate = "reasoning";
  return true;
}

/** A question the tutor is waiting on before the next hint can be unlocked. */
export function hasPendingQuestion(s: Session) {
  return s.gate !== "hint" && remainingHints(s) > 0;
}

export function pendingQuestion(s: Session, content: TaskContent) {
  return s.gate === "reasoning" ? "What will you try with this hint?" : content.gateQuestion;
}

export const isHintRequest = (text: string) => /\bhints?\b/i.test(text);

export function youSay(s: Session, text: string, about: number | null = null) {
  s.chat.push({ role: "you", kind: "text", text, about });
}
function tutorSay(s: Session, m: Omit<ChatMessage, "role">) {
  s.chat.push({ role: "tutor", ...m });
}
export function tutorSays(s: Session, text: string, step: number | null = null, locked = false) {
  tutorSay(s, { kind: "text", text, step, locked });
}

/**
 * The student asks for a hint in the chat. Returns the number of the hint they may have next, so its text can be
 * written, or null after the tutor has said why not. Nothing is charged yet: see `deliverHint`.
 */
export function requestHint(s: Session, content: TaskContent, now = Date.now()): number | null {
  const no = (text: string, kind: ChatMessage["kind"] = "text") => (tutorSay(s, { kind, text }), null);
  if (s.budget === 0) return no("Hints are off for this exercise. Use “Change hints” at the top to turn them on.");
  if (remainingHints(s) === 0) return no("You've used all your hints. Keep working, ask me a question, or change the number of hints at the top.");
  if (!hasWork(s)) return no("Write a first step before asking for a hint. If you don't know where to start, tell me that instead.");
  if (hasPendingQuestion(s))
    return no(`Answer this first to unlock hint ${s.revealedHints.length + 1}: ${pendingQuestion(s, content)}`, "question");
  if (s.revealedHints.length >= content.hints.length) return no("There are no more hints for this exercise.");
  const wait = hintCooldownLeft(s, now);
  if (wait > 0) {
    const secs = Math.ceil(wait / 1000);
    return no(`Hint ${s.revealedHints.length + 1} will be ready in ${secs} ${secs === 1 ? "second" : "seconds"}. Keep working on your attempt until then.`, "wait");
  }
  return s.revealedHints.length + 1;
}

/** Uses up hint `n` and shows it with the question that unlocks the next one. Call once its text has arrived. */
export function deliverHint(s: Session, content: TaskContent, n: number, text = content.hints[n - 1]!, now = Date.now()) {
  if (s.revealedHints.length !== n - 1 || !revealHint(s, content)) return;
  s.hintTexts[n - 1] = text;
  s.lastHintAt = new Date(now).toISOString();
  tutorSay(s, { kind: "hint", hint: n, text });
  if (remainingHints(s) > 0)
    tutorSay(s, { kind: "question", text: `To unlock hint ${n + 1}: ${pendingQuestion(s, content)}` });
  else tutorSay(s, { kind: "text", text: "That was your last hint. Keep working, or ask me a question." });
}

/** A hint with the prepared text, in one go. */
export function askForHint(s: Session, content: TaskContent, now = Date.now()) {
  const n = requestHint(s, content, now);
  if (n) deliverHint(s, content, n, undefined, now);
}

/** The student's chat message answers the tutor's question. Any non-empty answer counts; nothing is marked. */
export function answerQuestion(s: Session, content: TaskContent, text: string, now = Date.now()): boolean {
  if (!advanceGate(s, text)) return false;
  if (s.gate === "recall") tutorSay(s, { kind: "question", text: content.gateQuestion });
  else if (hintCooldownLeft(s, now) > 0)
    tutorSay(s, { kind: "text", text: `Hint ${s.revealedHints.length + 1} is unlocked. You can ask for it once the countdown below the chat runs out.` });
  else tutorSay(s, { kind: "text", text: `Hint ${s.revealedHints.length + 1} is unlocked. Ask for it whenever you like.` });
  return true;
}

export function advanceGate(s: Session, response: string): boolean {
  if (!response.trim() || s.gate === "hint") return false;
  s.gateResponses.push(response.trim());
  s.gate = s.gate === "reasoning" ? "recall" : "hint";
  return true;
}

export const answerRequest = /answer|solution|solve it|just tell|give me the|show me the proof|finish it/i;

/** The first step still empty, else the one the last review flagged: where a reply sends the student back to. */
export function nextStepToTry(s: Session, content: TaskContent): number {
  const empty = s.blocks.findIndex((b) => !b.trim());
  if (empty !== -1) return empty;
  return hasOpenGap(s) ? currentGap(s, content).step : s.blocks.length - 1;
}

/**
 * Prepared tutor reply. `about` is the step the student chose in the composer, if any;
 * the returned `step` is the step the reply sends them back to, or null to let the caller pick.
 */
export function tutorReply(content: TaskContent, question: string, count: number, about: number | null = null) {
  if (answerRequest.test(question))
    return {
      locked: true,
      step: about,
      text: "I won't give the full answer. Which step do you want to try next? I can ask you a question about it.",
    };
  // "I'm stuck on step N" from the menu gets the reply written for that step, not the generic one
  const forStep = about !== null && /^I'm stuck on step/i.test(question) ? content.tutor.keywords.find((k) => k.step === about) : undefined;
  const hit = forStep ?? content.tutor.keywords.find((k) => k.test.test(question));
  return {
    locked: false,
    step: about ?? hit?.step ?? null,
    text: hit?.reply ?? content.tutor.fallbacks[count % content.tutor.fallbacks.length]!,
  };
}

/** The outcome the next review will show for the current scenario. */
export function nextOutcome(s: Session): Scenario {
  const script = scripts[s.scenario];
  return script[Math.min(s.reviews.length, script.length - 1)]!;
}

export function loadSample(s: Session, content: TaskContent) {
  s.blocks = [...content.samples[nextOutcome(s)]] as Blocks;
}

export type SubmitResult = "ok" | "empty" | "unchanged";

export function submitReview(s: Session): SubmitResult {
  if (!hasWork(s)) return "empty";
  const last = s.reviews.at(-1);
  if (last && s.blocks.every((b, i) => b === last.blocks[i])) return "unchanged";
  s.reviews.push({
    version: s.reviews.length + 1,
    blocks: [...s.blocks] as Blocks,
    outcome: nextOutcome(s),
    explanation: "",
    explained: false,
    at: new Date().toISOString(),
    confidence: null,
  });
  return "ok";
}

export function latestReview(s: Session): Review | undefined {
  return s.reviews.at(-1);
}

export function isStale(s: Session): boolean {
  const r = latestReview(s);
  return !!r && s.blocks.some((b, i) => b !== r.blocks[i]);
}

export function hasOpenGap(s: Session): boolean {
  const r = latestReview(s);
  return !!r && !r.pending && !r.error && r.outcome !== "clear";
}

/** The problem a review found. The prepared one only stands in while a review is pending. */
export function reviewGap(r: Review | undefined, content: TaskContent): ReviewGap {
  return r?.gap ?? content.gap;
}
export function currentGap(s: Session, content: TaskContent): ReviewGap {
  return reviewGap(latestReview(s), content);
}

/** What each step does right, according to a review. */
export function reviewSupported(r: Review | undefined, content: TaskContent): string[] {
  return r?.supported ?? content.supported;
}

export interface AiReview {
  outcome: "clear" | "issue";
  gap: ReviewGap | null;
  supported: string[];
}

/** Applies the AI's review to attempt `version`. The same problem in the same step as last time reads as a repeat. */
export function applyAiReview(s: Session, content: TaskContent, version: number, result: AiReview) {
  const r = s.reviews.find((x) => x.version === version);
  if (!r) return;
  r.pending = false;
  r.error = undefined;
  r.supported = result.supported;
  if (result.outcome === "clear" || !result.gap) {
    r.outcome = "clear";
    r.gap = null;
    return;
  }
  const prev = s.reviews.find((x) => x.version === version - 1);
  const repeated = !!prev && prev.outcome !== "clear" && reviewGap(prev, content).step === result.gap.step;
  r.outcome = repeated ? "repeat" : "issue";
  r.gap = result.gap;
}

/** The AI could not review attempt `version`. */
export function failReview(s: Session, version: number, error: string) {
  const r = s.reviews.find((x) => x.version === version);
  if (!r) return;
  r.pending = false;
  r.error = error;
}

/** Drops the latest review if it failed, so the same attempt can be submitted again. True if one was dropped. */
export function discardFailedReview(s: Session): boolean {
  if (!latestReview(s)?.error) return false;
  s.reviews.pop();
  if (s.seenReview > s.reviews.length) s.seenReview = s.reviews.length;
  return true;
}

export function explainIssue(s: Session, explanation: string, confidence: Confidence | null = null): boolean {
  const r = latestReview(s);
  if (!r || !explanation.trim() || r.outcome === "clear") return false;
  r.explanation = explanation.trim();
  r.explained = true;
  r.confidence = confidence;
  return true;
}

/** Record that a step was fixed after the student explained why it failed: it reads "revised", not "you wrote". */
export function markRevised(s: Session, step: number) {
  if (!s.revisedWithFeedback.includes(step)) s.revisedWithFeedback.push(step);
}

export function relabel(flags: Record<string, string>, id: string, value: string | null) {
  if (value === null) delete flags[id];
  else flags[id] = value;
}

export function contributionEntries(s: Session, content: TaskContent): Contribution[] {
  return [
    ...s.blocks.flatMap((b, i) =>
      b.trim()
        ? [
            {
              id: `step-${i}`,
              origin: (s.revisedWithFeedback.includes(i) ? "revised" : "you") as Origin,
              title: content.steps[i]!.label,
              evidence: b,
              step: i,
            },
          ]
        : [],
    ),
    ...s.gateResponses.map((response, i) => ({
      id: `response-${i}`,
      origin: "you" as const,
      title: i % 2 === 0 ? "Your plan after a hint" : "Your answer to a recall question",
      evidence: response,
      step: null,
    })),
    ...s.revealedHints.map((i) => ({
      id: `hint-${i}`,
      origin: "supplied" as const,
      title: `Hint ${i + 1}`,
      evidence: s.hintTexts[i] ?? content.hints[i]!,
      step: null,
      target: "tutor" as const,
    })),
    ...s.exchanges.map((e, i) => ({
      id: `exchange-${i}`,
      origin: "prompted" as const,
      title: `Tutor question ${i + 1}`,
      evidence: e.reply,
      step: null,
      target: "tutor" as const,
    })),
    ...s.reviews
      .filter((r) => r.explained)
      .map((r) => ({
        id: `explanation-${r.version}`,
        origin: "you" as const,
        title: `Your explanation of the problem (attempt ${r.version})`,
        evidence: r.explanation,
        step: null,
      })),
    ...s.policyHistory.map((p, i) => ({
      id: `policy-${i}`,
      origin: "setting" as const,
      title: "Hints changed",
      evidence: p,
      step: null,
    })),
  ];
}

/**
 * The "% done by me" meter: the share of everything in the exercise that came from the student. Their own and
 * revised entries count fully, entries they relabelled as mixed count half; setting changes don't count.
 * Null while there is nothing to count.
 */
export function shareByYou(s: Session, content: TaskContent): number | null {
  const counted = contributionEntries(s, content).filter((c) => c.origin !== "setting");
  if (!counted.length) return null;
  const score = counted.reduce((sum, c) => {
    const o = displayOrigin(c, s.flags);
    return sum + (o === "you" || o === "revised" ? 1 : o === "mixed" ? 0.5 : 0);
  }, 0);
  return Math.round((score / counted.length) * 100);
}

/**
 * Each step's concept is "demonstrated" once it's written and either never touched by a hint or
 * tutor exchange, or shown independently afterward in "Explain it back". Otherwise, once written,
 * it's "assisted" — not a lesser grade, just an honest record that help was used (G51).
 */
export function conceptStatus(s: Session, content: TaskContent, i: number): ConceptStatus {
  if (!s.blocks[i]?.trim()) return "not-attempted";
  const touchedByHelp = s.revealedHints.length > 0 || s.exchanges.some((e) => e.step === i);
  const stillOpenGap = hasOpenGap(s) && i === currentGap(s, content).step;
  if (touchedByHelp && (!s.explainedBack || stillOpenGap)) return "assisted";
  return "demonstrated";
}

export function conceptChips(s: Session, content: TaskContent) {
  return content.steps.map((step, i) => ({ label: step.label, status: conceptStatus(s, content, i) }));
}

/**
 * Scripted "covered vs. gap" feedback for the optional "Explain it back" check, built from the same
 * fixtures the review screen already uses (G22): the per-step support lines, and the unresolved gap
 * if the exercise was finished with one still open.
 */
export function explainBackFeedback(s: Session, content: TaskContent) {
  const openGap = hasOpenGap(s);
  const gap = currentGap(s, content);
  const covered = reviewSupported(latestReview(s), content).filter((line, i) => !!line && !(openGap && i === gap.step));
  return { covered, gap: openGap ? gap : null };
}

/** Completing the check clears "assisted" status for every concept in this exercise (G52). */
export function markExplainedBack(s: Session) {
  s.explainedBack = true;
  s.explainBackSubmittedAt = new Date().toISOString();
}
