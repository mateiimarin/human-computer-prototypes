import { describe, expect, it } from "vitest";
import { contents } from "../app/data/content";
import { createSession, deliverHint, requestHint, shareByYou, youSay } from "../app/domain/session";
import type { StudyEvent, StudyState } from "../app/composables/useStudy";
import { buildReport, pageKey, replay } from "../app/lib/studyReport";

const content = contents["saddle-a"]!;
const T0 = Date.UTC(2026, 11, 10, 12, 0, 0);
const s = (x: number) => x * 1000;

function study(events: StudyEvent[], extra: Partial<StudyState> = {}): StudyState {
  return { code: "ABC234", variant: "a", openedAt: T0, startedAt: T0 + s(10), endedAt: T0 + s(1000), endReason: "finished", events, keystrokes: {}, ...extra };
}
const ev = (t: number, type: string, path: string, data?: Record<string, unknown>): StudyEvent => ({ t: s(t), type, path, ...(data ? { data } : {}) });

describe("page keys", () => {
  it("names the study's pages", () => {
    expect(pageKey("/")).toBe("welcome");
    expect(pageKey("/done")).toBe("end");
    expect(pageKey("/task/saddle-a")).toBe("exercise");
    expect(pageKey("/task/saddle-a/work")).toBe("work");
    expect(pageKey("/task/saddle-a/explain")).toBe("explain");
  });
});

describe("replaying the log", () => {
  it("adds up time per page, minus hidden, idle and unloaded time", () => {
    const events = [
      ev(0, "app_opened", "/", { visible: true }),
      ev(10, "page_view", "/task/saddle-a/work", { path: "/task/saddle-a/work" }),
      ev(40, "tab_hidden", "/task/saddle-a/work"),
      ev(50, "tab_visible", "/task/saddle-a/work"),
      ev(60, "idle_start", "/task/saddle-a/work"),
      ev(90, "idle_end", "/task/saddle-a/work"),
      ev(100, "page_unload", "/task/saddle-a/work"),
      ev(105, "page_reload", "/task/saddle-a/work", { visible: true }),
      ev(120, "page_view", "/task/saddle-a/review", { path: "/task/saddle-a/review" }),
    ];
    const tl = replay(events, s(130), s(10), s(130));
    expect(tl.pages.welcome!.total_s).toBe(10);
    // 10→100 and 105→120 on Work
    expect(tl.pages.work!.total_s).toBe(105);
    expect(tl.pages.work!.visible_s).toBe(95);
    expect(tl.pages.work!.active_s).toBe(65);
    expect(tl.pages.work!.visits).toBe(2);
    expect(tl.pages.review!.total_s).toBe(10);
    expect(tl.window.hiddenCount).toBe(1);
    expect(tl.window.hiddenMs).toBe(s(10));
    expect(tl.window.idleMs).toBe(s(30));
    expect(tl.window.unloadedMs).toBe(s(5));
  });

  it("sorts back-dated events (idle starts at the last input)", () => {
    const events = [ev(0, "app_opened", "/task/saddle-a/work"), ev(100, "idle_end", "/task/saddle-a/work"), ev(20, "idle_start", "/task/saddle-a/work")];
    const tl = replay(events, s(100));
    expect(tl.pages.work!.active_s).toBe(20);
  });
});

describe("the report", () => {
  it("computes the required metrics from the log and the session", () => {
    const sess = createSession("saddle-a");
    sess.started = true;
    sess.budget = 3;
    sess.blocks = ["base case written", "", ""];
    youSay(sess, "hint");
    deliverHint(sess, content, requestHint(sess, content)!, "Look at n = 1.");
    sess.exchanges.push({ question: "What is k?", reply: "What do you assume?", about: null, step: 1, locked: false });
    sess.phase = "done";
    const events = [
      ev(0, "app_opened", "/"),
      ev(10, "study_started", "/"),
      ev(12, "page_view", "/task/saddle-a/setup", { path: "/task/saddle-a/setup" }),
      ev(30, "setup_confirmed", "/task/saddle-a/setup", { taskId: "saddle-a", budget: 2, start: "blank", starterGuidance: false }),
      ev(30, "page_view", "/task/saddle-a/work", { path: "/task/saddle-a/work" }),
      ev(45, "attempt_edit", "/task/saddle-a/work", { taskId: "saddle-a", step: 1, chars: 3, first: true }),
      ev(90, "chat_message", "/task/saddle-a/work", { taskId: "saddle-a", role: "you", text: "hint", intent: "hint_request", attemptChars: 17 }),
      ev(92, "hint_revealed", "/task/saddle-a/work", { taskId: "saddle-a", n: 1, requestedT: s(90) }),
      ev(120, "hint_budget_changed", "/task/saddle-a/work", { taskId: "saddle-a", from: 2, to: 3, used: 1 }),
      ev(200, "chat_message", "/task/saddle-a/work", { taskId: "saddle-a", role: "you", text: "What is k?", intent: "question", chars: 10, attemptChars: 30 }),
      ev(203, "tutor_exchange", "/task/saddle-a/work", { taskId: "saddle-a", mode: "chat", question: "What is k?", reply: "What do you assume?", askedT: s(200) }),
      ev(500, "paste", "/task/saddle-a/work", { field: "attempt-1", chars: 40 }),
      ev(900, "page_view", "/task/saddle-a/reflect", { path: "/task/saddle-a/reflect" }),
      ev(990, "study_ended", "/task/saddle-a/reflect", { reason: "finished" }),
    ];
    const r = buildReport({ study: study(events), session: sess, content, taskId: "saddle-a", now: T0 + s(2000) });
    expect(r.summary.time_to_first_hint_s).toBe(62);
    expect(r.summary.time_to_first_question_s).toBe(170);
    expect(r.summary.hints_used).toBe(1);
    expect(r.summary.questions_asked).toBe(1);
    expect(r.summary.done_by_me_pct).toBe(shareByYou(sess, content));
    expect(r.summary.work_page_time_s).toBe(870);
    expect(r.summary.finished_task).toBe(true);
    expect(r.summary.time_to_first_attempt_edit_s).toBe(15);
    expect(r.summary.time_to_first_help_request_s).toBe(60);
    expect(r.summary.attempt_chars_before_first_help).toBe(17);
    expect(r.summary.wrote_before_first_help).toBe(true);
    expect(r.summary.hint_budget_increases).toBe(1);
    expect(r.summary.initial_hint_budget).toBe(2);
    expect(r.summary.hint_budget_max).toBe(3);
    expect(r.summary.attempt_pastes).toBe(1);
    expect(r.summary.study_duration_s).toBe(990);
    expect(r.summary.time_on_task_s).toBe(970);
    expect(r.hints[0]).toMatchObject({ n: 1, requested_at_s: 60, shown_at_s: 62, text: "Look at n = 1." });
    expect(r.variant).toBe("A");
    expect(r.who_thought_it_shown).toBe(true);
    expect(JSON.parse(JSON.stringify(r)).summary.hints_used).toBe(1);
  });

  it("marks a study ended early as not finished, and works with no session", () => {
    const r = buildReport({ study: study([ev(0, "app_opened", "/")], { endReason: "ended-early", variant: "b" }), taskId: "saddle-a", now: T0 });
    expect(r.summary.finished_task).toBe(false);
    expect(r.summary.end_reason).toBe("ended-early");
    expect(r.summary.time_to_first_hint_s).toBeNull();
    expect(r.variant).toBe("B");
    expect(r.who_thought_it_shown).toBe(false);
  });
});
