import type { Session, TaskContent } from "~/data/types";
import type { StudyEvent, StudyState } from "~/composables/useStudy";
import { variants } from "./variants";
import { STUDY_SCHEMA_VERSION } from "./study";
import { latestReview, shareByYou } from "../domain/session";

/**
 * Turns the study's event log and the final session into the data a participant hands over.
 * Pure: everything it needs is passed in, so it can be tested without a browser.
 *
 * Times are in seconds, rounded to 0.1 s. "Work start" is the moment the participant confirmed the help
 * settings and the workspace opened; it is the reference for "time until …" metrics.
 */

export interface ReportInput {
  study: StudyState;
  session?: Session;
  content?: TaskContent;
  taskId: string;
  taskTitle?: string;
  /** Epoch ms used as the end when the study has not ended yet. */
  now: number;
  environment?: Record<string, unknown>;
}

type PageKey = "welcome" | "exercise" | "setup" | "work" | "review" | "reflect" | "explain" | "end" | "other";

export function pageKey(path: string | undefined): PageKey {
  if (!path || path === "/") return "welcome";
  if (path === "/done") return "end";
  const m = path.match(/^\/task\/[^/]+(?:\/([a-z]+))?\/?$/);
  if (!m) return "other";
  const step = m[1];
  if (!step) return "exercise";
  return (["setup", "work", "review", "reflect", "explain"] as const).find((s) => s === step) ?? "other";
}

const sec = (ms: number | null | undefined) => (ms === null || ms === undefined || !Number.isFinite(ms) ? null : Math.round(ms / 100) / 10);
const round1 = (x: number | null) => (x === null ? null : Math.round(x * 10) / 10);
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const chars = (s: string | undefined) => (s ?? "").trim().length;

export interface PageTime {
  visits: number;
  /** Wall-clock time on the page while it was loaded. */
  total_s: number;
  /** ...of which the tab was visible. */
  visible_s: number;
  /** ...of which the tab was visible and the participant not idle (no input for a minute). */
  active_s: number;
}

interface Timeline {
  pages: Record<string, PageTime>;
  /** Within [from, to): time the tab was hidden, the window unfocused, or idle; and how often. */
  window: { hiddenMs: number; hiddenCount: number; blurMs: number; blurCount: number; idleMs: number; idleCount: number; unloadedMs: number };
}

/**
 * Replays the log as a sequence of states (page, tab visible, window focused, idle, page loaded) and adds up how
 * long each state lasted. `from`/`to` bound the window for the hidden/blur/idle totals.
 */
export function replay(events: StudyEvent[], end: number, from = 0, to = end): Timeline {
  const sorted = events.map((e, i) => ({ e, i })).sort((a, b) => a.e.t - b.e.t || a.i - b.i).map((x) => x.e);
  const pages: Record<string, PageTime> = {};
  const w = { hiddenMs: 0, hiddenCount: 0, blurMs: 0, blurCount: 0, idleMs: 0, idleCount: 0, unloadedMs: 0 };
  let page: PageKey = "welcome";
  let visible = true;
  let focused = true;
  let idle = false;
  let loaded = true;
  let t = sorted[0]?.t ?? 0;
  const page_ = (k: string) => (pages[k] ??= { visits: 0, total_s: 0, visible_s: 0, active_s: 0 });

  const advance = (until: number) => {
    const dt = Math.max(0, Math.min(until, end) - t);
    if (dt > 0) {
      if (loaded) {
        const p = page_(page);
        p.total_s += dt;
        if (visible) p.visible_s += dt;
        if (visible && !idle) p.active_s += dt;
      }
      const lo = Math.max(t, from);
      const hi = Math.min(t + dt, to);
      const inWin = Math.max(0, hi - lo);
      if (inWin > 0) {
        if (!loaded) w.unloadedMs += inWin;
        else {
          if (!visible) w.hiddenMs += inWin;
          if (!focused) w.blurMs += inWin;
          if (idle && visible) w.idleMs += inWin;
        }
      }
    }
    t = Math.max(t, Math.min(until, end));
  };
  const inWindow = (at: number) => at >= from && at < to;

  for (const e of sorted) {
    advance(e.t);
    const enterPage = (path: string | undefined) => {
      const k = pageKey(path);
      if (k !== page || !page_(k).visits) page_(k).visits++;
      page = k;
    };
    switch (e.type) {
      case "app_opened":
      case "page_reload":
        loaded = true;
        visible = e.data?.visible !== false;
        focused = e.data?.focused !== false;
        idle = false;
        page = pageKey(e.path);
        page_(page).visits++;
        break;
      case "page_unload":
        loaded = false;
        break;
      case "page_view":
        enterPage(String(e.data?.path ?? e.path));
        break;
      case "tab_hidden":
        if (visible && inWindow(e.t)) w.hiddenCount++;
        visible = false;
        break;
      case "tab_visible":
        visible = true;
        break;
      case "window_blur":
        if (focused && inWindow(e.t)) w.blurCount++;
        focused = false;
        break;
      case "window_focus":
        focused = true;
        break;
      case "idle_start":
        if (!idle && inWindow(e.t)) w.idleCount++;
        idle = true;
        break;
      case "idle_end":
        idle = false;
        break;
    }
  }
  advance(end);
  for (const p of Object.values(pages)) {
    p.total_s = sec(p.total_s)!;
    p.visible_s = sec(p.visible_s)!;
    p.active_s = sec(p.active_s)!;
  }
  return { pages, window: w };
}

export function buildReport(input: ReportInput) {
  const { study, session: s, content, taskId } = input;
  const ev = study.events;
  const endAbs = study.endedAt ?? input.now;
  const end = endAbs - study.openedAt;
  const rel = (abs: number | null) => (abs === null ? null : abs - study.openedAt);
  const forTask = (e: StudyEvent) => e.data?.taskId === undefined || e.data.taskId === taskId;
  const of = (type: string) => ev.filter((e) => e.type === type && forTask(e));

  const workStart = of("setup_confirmed")[0]?.t ?? null;
  const studyStart = rel(study.startedAt) ?? 0;
  const since = (t: number | null | undefined, ref: number | null) => (t === null || t === undefined || ref === null ? null : sec(t - ref));

  const tl = replay(ev, end, workStart ?? end, end);
  const work = tl.pages.work ?? { visits: 0, total_s: 0, visible_s: 0, active_s: 0 };

  // Student messages in the tutor chat, by what they were
  const sent = of("chat_message").filter((e) => e.data?.role === "you");
  const withIntent = (...k: string[]) => sent.filter((e) => k.includes(String(e.data?.intent)));
  const hintRequests = withIntent("hint_request");
  const questionIntents = ["question", "answer_request", "quick_check", "quick_start", "quick_notation"];
  const exchanges = of("tutor_exchange").filter((e) => !e.data?.starter);
  const typedExchanges = exchanges.filter((e) => !String(e.data?.mode ?? "chat").startsWith("quick"));
  const hintsRevealed = of("hint_revealed");
  const budgetChanges = of("hint_budget_changed");
  const setup = of("setup_confirmed")[0]?.data ?? {};
  const shareEvents = of("share_changed").map((e) => Number(e.data?.pct)).filter((x) => Number.isFinite(x));
  const firstEdit = of("attempt_edit")[0]?.t ?? null;
  const firstHelp = [hintRequests[0]?.t, withIntent(...questionIntents)[0]?.t].filter((x): x is number => x !== undefined).sort((a, b) => a - b)[0] ?? null;
  const firstHelpMsg = sent.find((e) => e.t === firstHelp);
  const aiCalls = of("ai_call");
  const reviewsSubmitted = of("review_submitted");
  const reviewResults = of("review_result");
  const pastes = of("paste");
  const copies = of("copy");
  const reviews = s?.reviews ?? [];
  const last = s ? latestReview(s) : undefined;
  const finalShare = s && content ? shareByYou(s, content) : null;
  const finished = study.endReason === "finished" && s?.phase === "done";
  const attemptKeys = Object.entries(study.keystrokes).filter(([k]) => /^attempt-\d+$/.test(k));
  const attemptDeletes = Object.entries(study.keystrokes).filter(([k]) => /^attempt-\d+:delete$/.test(k));
  const sum = (xs: [string, number][]) => xs.reduce((a, [, n]) => a + n, 0);

  const summary = {
    // ── The metrics the study plan asks for ──────────────────────────────────────────────
    /** Seconds from work start until the first hint was shown. Null if no hint was used. */
    time_to_first_hint_s: since(hintsRevealed[0]?.t, workStart),
    /** Seconds from work start until the first question to the tutor was sent (typed or a quick action). */
    time_to_first_question_s: since(exchanges[0]?.data?.askedT as number | undefined, workStart),
    hints_used: s?.revealedHints.length ?? hintsRevealed.length,
    /** Questions the tutor answered (typed questions and quick actions; the starter question is not counted). */
    questions_asked: exchanges.length,
    /** The "% done by me" meter at the end. */
    done_by_me_pct: finalShare,
    /** Wall-clock seconds on the Work page (all visits). */
    work_page_time_s: work.total_s,
    /** Reached "Finish" on the last screen (false if the participant ended the study early). */
    finished_task: finished,

    // ── Outcome ──────────────────────────────────────────────────────────────────────────
    end_reason: study.endReason,
    /** The latest AI review found no problem. */
    solved_per_last_review: !!last && !last.pending && !last.error && last.outcome === "clear",
    reviews_submitted: reviewsSubmitted.length,
    reviews_with_issue: reviews.filter((r) => !r.pending && !r.error && r.outcome !== "clear").length,
    reviews_repeated_issue: reviews.filter((r) => r.outcome === "repeat").length,
    review_errors: reviewResults.filter((e) => e.data?.error).length,
    time_to_first_review_s: since(reviewsSubmitted[0]?.t, workStart),
    steps_revised_after_feedback: s?.revisedWithFeedback.length ?? 0,
    explanations_of_mistakes: reviews.filter((r) => r.explained).length,

    // ── Time ─────────────────────────────────────────────────────────────────────────────
    study_duration_s: sec(end - studyStart),
    /** From work start to the end of the study: the whole time spent on the problem, all pages included. */
    time_on_task_s: since(end, workStart),
    work_page_visible_s: work.visible_s,
    work_page_active_s: work.active_s,
    work_page_visits: work.visits,
    setup_page_time_s: tl.pages.setup?.total_s ?? 0,
    review_page_time_s: tl.pages.review?.total_s ?? 0,
    reflect_page_time_s: tl.pages.reflect?.total_s ?? 0,
    welcome_page_time_s: tl.pages.welcome?.total_s ?? 0,

    // ── Attempt first: how much the participant tried before asking for help ─────────────
    time_to_first_attempt_edit_s: since(firstEdit, workStart),
    /** Seconds from work start until the first request for help of any kind (hint or question). */
    time_to_first_help_request_s: since(firstHelp, workStart),
    /** Characters in the attempt when help was first requested (0 = asked before writing anything). */
    attempt_chars_before_first_help: firstHelpMsg ? Number(firstHelpMsg.data?.attemptChars ?? 0) : null,
    wrote_before_first_help: firstHelpMsg ? Number(firstHelpMsg.data?.attemptChars ?? 0) > 0 : null,
    attempt_steps_filled: s ? s.blocks.filter((b) => b.trim()).length : 0,
    attempt_final_chars: s ? s.blocks.reduce((a, b) => a + chars(b), 0) : 0,
    attempt_keystrokes: sum(attemptKeys),
    attempt_deletions: sum(attemptDeletes),
    attempt_pastes: pastes.filter((e) => /^attempt-\d+$/.test(String(e.data?.field))).length,
    attempt_pasted_chars: pastes.filter((e) => /^attempt-\d+$/.test(String(e.data?.field))).reduce((a, e) => a + Number(e.data?.chars ?? 0), 0),
    notes_final_chars: chars(s?.notes),
    step_prompts_shown_at_end: s?.scaffoldVisible ?? null,
    step_prompts_toggles: of("step_prompts_toggled").length,

    // ── Hints ────────────────────────────────────────────────────────────────────────────
    hint_times_since_work_start_s: hintsRevealed.map((e) => since(e.t, workStart)),
    hint_gaps_s: hintsRevealed.map((e, i) => (i === 0 ? since(e.t, workStart) : sec(e.t - hintsRevealed[i - 1]!.t))),
    hint_requests: hintRequests.length,
    /** Requests that did not produce a hint (no hints left, gate question unanswered, nothing written, AI error, cooldown). */
    hint_requests_refused: Math.max(0, hintRequests.length - hintsRevealed.length),
    gate_answers: of("gate_answered").length,
    gate_answer_mean_chars: round1(mean(of("gate_answered").map((e) => Number(e.data?.chars ?? 0)))),
    /** Hint requests refused because of the wait between hints (the tutor's "wait" message). */
    hint_cooldown_blocks: of("chat_message").filter((e) => e.data?.role === "tutor" && e.data?.kind === "wait").length + of("hint_cooldown_blocked").length,
    initial_hint_budget: (setup.budget as number | undefined) ?? null,
    final_hint_budget: s?.budget ?? null,
    hint_budget_increases: budgetChanges.filter((e) => Number(e.data?.to) > Number(e.data?.from)).length,
    hint_budget_decreases: budgetChanges.filter((e) => Number(e.data?.to) < Number(e.data?.from)).length,
    hint_budget_max: Math.max(Number(setup.budget ?? 0), ...budgetChanges.map((e) => Number(e.data?.to ?? 0))),
    hint_settings_opened: of("hint_settings_opened").length,
    /** Opened the "Change hints" dialog but closed it without a change. */
    hint_settings_abandoned: of("hint_settings_closed").filter((e) => !e.data?.changed).length,

    // ── Tutor ────────────────────────────────────────────────────────────────────────────
    questions_typed: typedExchanges.length,
    quick_check_my_step: exchanges.filter((e) => e.data?.mode === "quick_check").length,
    quick_where_to_start: exchanges.filter((e) => e.data?.mode === "quick_start").length,
    quick_explain_notation: exchanges.filter((e) => e.data?.mode === "quick_notation").length,
    /** Messages asking for the answer outright. */
    answer_requests: withIntent("answer_request").length,
    answers_withheld: exchanges.filter((e) => e.data?.locked).length,
    question_mean_chars: round1(mean(withIntent("question", "answer_request").map((e) => Number(e.data?.chars ?? 0)))),
    student_messages: sent.length,
    messages_lost_to_ai_errors: of("chat_message_withdrawn").length,
    tutor_panel_opened: of("tutor_panel_opened").length,
    starter_question_shown: of("tutor_exchange").some((e) => e.data?.starter),

    // ── Leaving the app (possible use of other tools) ───────────────────────────────────
    tab_hidden_count: tl.window.hiddenCount,
    tab_hidden_s: sec(tl.window.hiddenMs),
    window_blur_count: tl.window.blurCount,
    window_blur_s: sec(tl.window.blurMs),
    idle_periods: tl.window.idleCount,
    idle_s: sec(tl.window.idleMs),
    copies: copies.length,
    copied_chars: copies.reduce((a, e) => a + Number(e.data?.chars ?? 0), 0),
    copies_from_exercise: copies.filter((e) => e.data?.from === "exercise").length,
    pastes: pastes.length,
    pasted_chars: pastes.reduce((a, e) => a + Number(e.data?.chars ?? 0), 0),

    // ── "% done by me" over time ────────────────────────────────────────────────────────
    done_by_me_min_pct: shareEvents.length ? Math.min(...shareEvents) : null,
    done_by_me_max_pct: shareEvents.length ? Math.max(...shareEvents) : null,

    // ── Reflection ───────────────────────────────────────────────────────────────────────
    label_corrections: s ? Object.keys(s.flags).length : 0,
    explained_back: s?.explainedBack ?? false,
    explain_back_chars: s?.explainedBack ? chars(s.explainBackDraft) : 0,

    // ── AI and reliability ───────────────────────────────────────────────────────────────
    ai_calls: aiCalls.length,
    ai_errors: aiCalls.filter((e) => !e.data?.ok).length,
    ai_mean_latency_s: sec(mean(aiCalls.filter((e) => e.data?.ok).map((e) => Number(e.data?.ms ?? 0)))),
    page_reloads: ev.filter((e) => e.type === "page_reload").length,
    exercise_resets: of("session_removed").length,
    js_errors: ev.filter((e) => e.type === "js_error").length,
  };

  const exchangesFull = exchanges.map((e, i) => ({
    n: i + 1,
    kind: String(e.data?.mode ?? "chat"),
    question: e.data?.question,
    asked_at_s: since(e.data?.askedT as number | undefined, workStart),
    answered_at_s: since(e.t, workStart),
    reply: e.data?.reply,
    withheld_answer: !!e.data?.locked,
  }));

  return {
    schema: "attempt-first-user-study",
    schema_version: STUDY_SCHEMA_VERSION,
    study_code: study.code,
    variant: variants[study.variant]?.label ?? study.variant,
    who_thought_it_shown: variants[study.variant]?.whoThoughtIt ?? null,
    exercise: { id: taskId, title: input.taskTitle ?? null },
    opened_at: new Date(study.openedAt).toISOString(),
    started_at: study.startedAt ? new Date(study.startedAt).toISOString() : null,
    work_started_at: workStart === null ? null : new Date(study.openedAt + workStart).toISOString(),
    ended_at: study.endedAt ? new Date(study.endedAt).toISOString() : null,
    exported_at: new Date(input.now).toISOString(),
    summary,
    pages: tl.pages,
    setup: {
      hint_budget: setup.budget ?? null,
      start: setup.start ?? null,
      starter_question: setup.starterGuidance ?? null,
    },
    hints: hintsRevealed.map((e, i) => ({
      n: i + 1,
      requested_at_s: since(e.data?.requestedT as number | undefined, workStart),
      shown_at_s: since(e.t, workStart),
      text: s?.hintTexts[i] ?? null,
    })),
    hint_budget_changes: budgetChanges.map((e) => ({ at_s: since(e.t, workStart), from: e.data?.from, to: e.data?.to, hints_used: e.data?.used })),
    tutor_questions: exchangesFull,
    reviews: reviews.map((r) => {
      const sub = reviewsSubmitted.find((e) => e.data?.version === r.version);
      const res = reviewResults.filter((e) => e.data?.version === r.version).at(-1);
      return {
        version: r.version,
        submitted_at_s: since(sub?.t, workStart),
        result_at_s: since(res?.t, workStart),
        outcome: r.pending ? "pending" : r.error ? "error" : r.outcome,
        error: r.error ?? null,
        problem_step: r.gap ? r.gap.step + 1 : null,
        problem: r.gap ? r.gap.title : null,
        explanation: r.explained ? r.explanation : null,
        confidence: r.confidence,
        attempt: r.blocks,
      };
    }),
    final_attempt: content ? content.steps.map((st, i) => ({ step: i + 1, label: st.label, text: s?.blocks[i] ?? "" })) : (s?.blocks ?? []),
    notes: s?.notes ?? "",
    explain_back: s?.explainedBack ? s.explainBackDraft : null,
    label_corrections: s ? s.flags : {},
    chat: (s?.chat ?? []).map((m) => ({ from: m.role === "you" ? "participant" : "tutor", kind: m.kind, ...(m.hint ? { hint: m.hint } : {}), text: m.text })),
    keystrokes_by_field: study.keystrokes,
    environment: input.environment ?? {},
    events: ev,
  };
}

export type StudyReport = ReturnType<typeof buildReport>;
