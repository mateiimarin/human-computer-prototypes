export type Scenario = "issue" | "repeat" | "clear";
export type StartApproach = "blank" | "scaffold";
export type Origin = "you" | "revised" | "prompted" | "supplied" | "setting";
export type Blocks = [string, string, string];
export type Phase = "setup" | "work" | "review" | "reflect" | "done";
export type Confidence = "low" | "medium" | "high";
/** A step's concept, tracked across the exercise: whether it was shown without help. */
export type ConceptStatus = "not-attempted" | "assisted" | "demonstrated";

export interface Task {
  id: string;
  /** Subject shown under the title, e.g. "Discrete Mathematics". */
  course: string;
  title: string;
  topic: string;
}

export interface ReviewGap {
  step: number;
  title: string;
  detail: string;
  /** A question that points at the gap without resolving it. */
  prompt: string;
  /** Short phrase shown under "Points to revisit". */
  revisit: string;
}

export interface TaskContent {
  taskId: string;
  statement: string;
  givens: string[];
  code?: { lang: string; source: string };
  steps: { label: string; scaffold: string; placeholder: string }[];
  hints: string[];
  /** Text the "fill with sample" buttons put into open-ended inputs. */
  sampleAnswers: { plan: string; recall: string; explanation: string };
  gateQuestion: string;
  starterQuestion: string;
  tutor: {
    keywords: { test: RegExp; reply: string; step?: number }[];
    fallbacks: string[];
    suggestions: string[];
  };
  samples: Record<Scenario, Blocks>;
  gap: ReviewGap;
  repeatNote: string;
  supported: [string, string, string];
}

export interface Exchange {
  question: string;
  reply: string;
  /** The step the student said the question is about. */
  about?: number | null;
  /** The step the reply sends the student back to. */
  step?: number | null;
  locked?: boolean;
}

/** One line of the tutor chat. Display only: contributions are derived from hints, exchanges and answers. */
export interface ChatMessage {
  role: "you" | "tutor";
  /** "wait": the tutor said the next hint isn't ready yet (the cooldown after a hint is still running). */
  kind: "text" | "hint" | "question" | "wait";
  text: string;
  /** Hint number, for kind "hint". */
  hint?: number;
  /** The step a tutor reply sends the student back to. */
  step?: number | null;
  locked?: boolean;
  /** The step a student's message is about. */
  about?: number | null;
}

export interface Review {
  version: number;
  blocks: Blocks;
  outcome: Scenario;
  explanation: string;
  explained: boolean;
  at: string;
  /** How sure the student was about the explanation, if they said. */
  confidence: Confidence | null;
  /** True while the AI review of this attempt is still being written. */
  pending?: boolean;
  /** Why the AI review failed, if it did. A failed review is discarded when the student leaves it. */
  error?: string;
  /** The AI review's problem, or null when it found none. Undefined while the review is pending. */
  gap?: ReviewGap | null;
  /** The AI review's per-step "what holds" lines. Undefined means the prepared ones apply. */
  supported?: string[];
}

export interface Session {
  taskId: string;
  phase: Phase;
  started: boolean;
  startedAt: string;
  /** How many hints the student agreed to (0–5). 0 means the tutor only asks questions. */
  budget: number;
  start: StartApproach;
  starterGuidance: boolean;
  blocks: Blocks;
  revealedHints: number[];
  /** When the last hint was shown (ISO time): the next one waits HINT_COOLDOWN_SECONDS from here. */
  lastHintAt?: string | null;
  gate: "hint" | "reasoning" | "recall";
  gateResponses: string[];
  exchanges: Exchange[];
  chat: ChatMessage[];
  policyHistory: string[];
  reviews: Review[];
  scenario: Scenario;
  /** Contribution id → the student's correction of its label (see relabelChoices). */
  flags: Record<string, string>;
  focusStep: number | null;
  /** Open the tutor panel on arrival in the workspace (set by "Show in tutor"). */
  openTutor?: boolean;
  /** The step the student last worked in: what "Check my step" checks. */
  activeStep: number | null;
  /** The text of each revealed hint, by hint index (written by the AI, or the prepared hint). */
  hintTexts: string[];
  /** What is typed in the tutor chat, kept while the panel changes. */
  tutorDraft: string;
  explainDraft: string;
  /** Confidence draft for the explanation being written, kept while the field changes. */
  explainConfidenceDraft: Confidence | null;
  seenReview: number;
  finishedAt: string | null;
  /** Step indices fixed after reading the review's feedback: labelled "revised", not "you wrote". */
  revisedWithFeedback: number[];
  /** Whether the step is shown with its scaffold prompt, independent of the set-up start choice. */
  scaffoldVisible: boolean;
  /** Free-text scratch space, not reviewed or reflected on. */
  notes: string;
  /** The optional post-reflection "explain it back" check: completing it clears "assisted" status. */
  explainedBack: boolean;
  explainBackDraft: string;
  explainBackSubmittedAt: string | null;
  /** The AI's feedback on the "Explain it back" explanation, once it has arrived. */
  explainBackFeedback: ExplainBackFeedback | null;
}

/** What an "Explain it back" explanation covers, and the most important part it misses, if any. */
export interface ExplainBackFeedback {
  covered: string[];
  gap: { title: string; detail: string } | null;
}

export interface Contribution {
  id: string;
  origin: Origin;
  title: string;
  evidence: string;
  step: number | null;
  /** Where "Show in…" leads when it is not an attempt step. */
  target?: "tutor";
}

/** The assistance agreement a new session starts from. */
export interface Defaults {
  budget: number;
  start: StartApproach;
  starterGuidance: boolean;
}
