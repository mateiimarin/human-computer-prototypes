import { useThrottleFn } from "@vueuse/core";
import type { ChatMessage, Session } from "~/data/types";
import { contentFor } from "~/data/content";
import { tasks } from "~/data/exercises";
import { answerRequest, hasPendingQuestion, isHintRequest, shareByYou } from "~/domain/session";
import { APP_STORAGE_KEY, EDIT_LOG_INTERVAL_MS, IDLE_AFTER_MS, STUDY_STORAGE_KEY } from "~/lib/study";
import type { StudyState } from "~/composables/useStudy";

/**
 * Logs the participant's interaction for the user study. Almost everything is derived by watching the app state
 * (hints, chat, reviews, settings) and the page (route, tab visibility, focus, idle, copy/paste), so components
 * don't need tracking calls. The state and the log are kept in sessionStorage, so a reload in the same tab
 * continues the study instead of losing it; nothing leaves the browser.
 */
export default defineNuxtPlugin(() => {
  const study = useStudy();
  const { track } = study;
  const app = useApp();
  const router = useRouter();
  const { id: variantId } = useVariant();

  // ── Restore after a reload ────────────────────────────────────────────────────────────
  let restored = false;
  try {
    const rawStudy = sessionStorage.getItem(STUDY_STORAGE_KEY);
    const rawApp = sessionStorage.getItem(APP_STORAGE_KEY);
    if (rawStudy) {
      study.state.value = JSON.parse(rawStudy) as StudyState;
      restored = true;
    }
    if (rawApp && restored) {
      const saved = JSON.parse(rawApp) as typeof app.state.value;
      // A review that was being written when the page went away will never arrive: let it be retried
      for (const s of Object.values(saved.sessions ?? {}))
        for (const r of s.reviews ?? [])
          if (r.pending) {
            r.pending = false;
            r.error = "The page was reloaded while the review was being written. Try again.";
            track("review_interrupted_by_reload", { taskId: s.taskId, version: r.version });
          }
      app.state.value = saved;
    }
  } catch {
    /* storage unavailable or corrupt: start fresh */
  }
  const pageState = () => ({ visible: document.visibilityState === "visible", focused: document.hasFocus() });
  track(restored ? "page_reload" : "app_opened", {
    ...pageState(),
    ...(restored ? {} : { query: window.location.search || undefined, referrer: document.referrer || undefined }),
  });

  // Until the participant starts, the variant follows `?variant=`; afterwards a change is only logged
  watch(
    variantId,
    (v, old) => {
      if (!study.started.value) study.state.value.variant = v;
      else if (old && v !== study.state.value.variant) track("variant_changed_mid_study", { to: v });
    },
    { immediate: true },
  );

  // ── Persist ───────────────────────────────────────────────────────────────────────────
  const save = () => {
    try {
      sessionStorage.setItem(STUDY_STORAGE_KEY, JSON.stringify(study.state.value));
      sessionStorage.setItem(APP_STORAGE_KEY, JSON.stringify(app.state.value));
    } catch {
      /* quota or private mode: the log still lives for this page load */
    }
  };
  const saveSoon = useThrottleFn(save, 400, true, false);
  watch([() => study.state.value, () => app.state.value], saveSoon, { deep: true });

  // ── Route ─────────────────────────────────────────────────────────────────────────────
  router.afterEach((to, from) => {
    if (to.path !== from.path) track("page_view", { path: to.path, from: from.path });
  });

  // ── Session state, per exercise ──────────────────────────────────────────────────────
  const editTimers = new Map<string, { last: number; timer?: ReturnType<typeof setTimeout>; fire?: () => void }>();
  /** Logs a text field's length: the first edit at once, then at most every few seconds, and always the final value. */
  function logEdit(key: string, type: string, data: () => Record<string, unknown>) {
    const now = Date.now();
    const rec = editTimers.get(key);
    if (rec?.timer) clearTimeout(rec.timer);
    if (!rec) {
      editTimers.set(key, { last: now });
      return track(type, { ...data(), first: true });
    }
    if (now - rec.last >= EDIT_LOG_INTERVAL_MS) {
      rec.last = now;
      rec.timer = undefined;
      return track(type, data());
    }
    rec.fire = () => {
      rec.last = Date.now();
      rec.timer = undefined;
      rec.fire = undefined;
      track(type, data());
    };
    rec.timer = setTimeout(rec.fire, EDIT_LOG_INTERVAL_MS - (now - rec.last));
  }
  /** Logs the edits still waiting for their interval, e.g. before the page goes away or the study ends. */
  const flushEdits = () => {
    for (const rec of editTimers.values())
      if (rec.timer) {
        clearTimeout(rec.timer);
        rec.fire?.();
      }
  };
  onBeforeStudyEnd(flushEdits);

  const attemptChars = (s: Session) => s.blocks.reduce((a, b) => a + b.trim().length, 0);

  /** What a participant's chat message was, judged by the same rules the tutor applies to it. */
  function intentOf(s: Session, m: ChatMessage) {
    if (/^Check my step \d+\.$/.test(m.text)) return "quick_check";
    if (m.text === "I don't know where to start.") return "quick_start";
    if (m.text === "Explain this notation.") return "quick_notation";
    if (isHintRequest(m.text)) return "hint_request";
    // While an unlock question is open, a message is its answer, unless it asks for the answer or is itself a question
    if (hasPendingQuestion(s) && !answerRequest.test(m.text) && !/\?\s*$/.test(m.text)) return "gate_answer";
    return answerRequest.test(m.text) ? "answer_request" : "question";
  }

  /** The latest of the participant's messages matching `test`, logged before now: when something was asked for. */
  function askedAt(taskId: string, test: (e: { text: string; intent: string }) => boolean) {
    for (let i = study.state.value.events.length - 1; i >= 0; i--) {
      const e = study.state.value.events[i]!;
      if (e.type === "chat_message" && e.data?.taskId === taskId && e.data.role === "you" && test({ text: String(e.data.text), intent: String(e.data.intent) }))
        return { t: e.t, intent: String(e.data.intent) };
    }
    return null;
  }

  for (const { id: taskId } of tasks) {
    const S = () => app.state.value.sessions[taskId];
    const content = () => contentFor(taskId);
    const sync = { flush: "sync" } as const;

    watch(() => !!S(), (has, had) => track(has ? "session_created" : "session_removed", { taskId }), sync);

    watch(() => S()?.started, (v, old) => {
      const s = S();
      if (s && v && old === false) track("setup_confirmed", { taskId, budget: s.budget, start: s.start, starterGuidance: s.starterGuidance });
    }, sync);

    watch(() => S()?.phase, (to, from) => {
      if (to && from && to !== from) track("phase_changed", { taskId, from, to });
    }, sync);

    // Chat: every message, and messages taken back after an AI error
    let chatCopy: ChatMessage[] = [...(S()?.chat ?? [])];
    watch(() => S()?.chat.length, (n, o) => {
      const s = S();
      if (!s || n === undefined) return (chatCopy = []);
      if (o === undefined) return (chatCopy = [...s.chat]);
      if (n > o)
        for (const m of s.chat.slice(o)) {
          const base = { taskId, role: m.role, kind: m.kind, text: m.text, chars: m.text.length };
          if (m.role === "you") track("chat_message", { ...base, intent: intentOf(s, m), about: m.about ?? null, attemptChars: attemptChars(s), filledSteps: s.blocks.filter((b) => b.trim()).length });
          else track("chat_message", { ...base, hint: m.hint, step: m.step ?? null, locked: m.locked || undefined });
        }
      else if (n < o) for (const m of chatCopy.slice(n)) track("chat_message_withdrawn", { taskId, role: m.role, text: m.text });
      chatCopy = [...s.chat];
    }, sync);

    watch(() => S()?.exchanges.length, (n, o) => {
      const s = S();
      if (!s || n === undefined || o === undefined || n <= o) return;
      for (const e of s.exchanges.slice(o)) {
        if (!e.question) {
          track("tutor_exchange", { taskId, starter: true, reply: e.reply });
          continue;
        }
        const asked = askedAt(taskId, (m) => m.text === e.question);
        const mode = asked?.intent.startsWith("quick") ? asked.intent : "chat";
        track("tutor_exchange", { taskId, mode, question: e.question, reply: e.reply, about: e.about ?? null, step: e.step ?? null, locked: !!e.locked, askedT: asked?.t });
      }
    }, sync);

    watch(() => S()?.revealedHints.length, (n, o) => {
      const s = S();
      if (!s || n === undefined || o === undefined || n <= o) return;
      const req = askedAt(taskId, (m) => m.intent === "hint_request");
      track("hint_revealed", { taskId, n, budget: s.budget, remaining: s.budget - n, requestedT: req?.t, attemptChars: attemptChars(s) });
    }, sync);

    watch(() => S()?.gateResponses.length, (n, o) => {
      const s = S();
      if (!s || n === undefined || o === undefined || n <= o) return;
      track("gate_answered", { taskId, n, chars: s.gateResponses[n - 1]?.length ?? 0 });
    }, sync);

    watch(() => S()?.budget, (to, from) => {
      const s = S();
      if (!s?.started || to === undefined || from === undefined || to === from) return;
      track("hint_budget_changed", { taskId, from, to, used: s.revealedHints.length });
    }, sync);

    // Reviews: submitted, sent to the AI (again), result or error, explanation of the mistake.
    // Not flushed synchronously: a review's result is written in several assignments, read it once they're all in.
    type RevState = { pending: boolean; explained: boolean };
    const snap = (s: Session | undefined) => new Map<number, RevState>((s?.reviews ?? []).map((r) => [r.version, { pending: !!r.pending, explained: r.explained }]));
    let revs = snap(S());
    watch(
      () => (S()?.reviews ?? []).map((r) => `${r.version}:${r.pending ? 1 : 0}:${r.error ? 1 : 0}:${r.explained ? 1 : 0}:${r.outcome}`).join("|"),
      () => {
        const s = S();
        const now = snap(s);
        for (const r of s?.reviews ?? []) {
          const before = revs.get(r.version);
          if (!before) track("review_submitted", { taskId, version: r.version, filledSteps: r.blocks.filter((b) => b.trim()).length, attemptChars: r.blocks.reduce((a, b) => a + b.trim().length, 0) });
          if (r.pending && !before?.pending) track("review_requested", { taskId, version: r.version });
          if (before?.pending && !r.pending)
            track("review_result", {
              taskId,
              version: r.version,
              outcome: r.error ? "error" : r.outcome,
              error: r.error,
              problemStep: r.gap ? r.gap.step + 1 : null,
              problem: r.gap?.title,
            });
          if (before && !before.explained && r.explained) track("mistake_explained", { taskId, version: r.version, chars: r.explanation.length, confidence: r.confidence });
          if (before?.explained && !r.explained) track("mistake_explanation_edited", { taskId, version: r.version });
        }
        for (const v of revs.keys()) if (!now.has(v)) track("review_discarded", { taskId, version: v });
        revs = now;
      },
    );

    watch(() => S()?.seenReview, (v, o) => {
      if (v && o !== undefined && v > o) track("review_seen", { taskId, version: v });
    }, sync);

    watch(() => S()?.revisedWithFeedback.length, (n, o) => {
      const s = S();
      if (!s || n === undefined || o === undefined || n <= o) return;
      track("revising_after_feedback", { taskId, step: (s.revisedWithFeedback[n - 1] ?? 0) + 1 });
    }, sync);

    watch(() => (S() ? JSON.stringify(S()!.flags) : undefined), (now, before) => {
      if (now === undefined || before === undefined) return;
      const a = JSON.parse(before) as Record<string, string>;
      const b = JSON.parse(now) as Record<string, string>;
      for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) if (a[k] !== b[k]) track("label_corrected", { taskId, id: k, from: a[k] ?? null, to: b[k] ?? null });
    }, sync);

    watch(() => S()?.scaffoldVisible, (on, old) => {
      if (on !== undefined && old !== undefined && on !== old) track("step_prompts_toggled", { taskId, on });
    }, sync);

    watch(() => S()?.explainedBack, (v, o) => {
      const s = S();
      if (s && v && o === false) track("explain_back_submitted", { taskId, chars: s.explainBackDraft.trim().length });
    }, sync);

    watch(() => S()?.finishedAt, (v, o) => {
      if (v && !o) track("exercise_finished", { taskId });
    }, sync);

    // Text: the attempt steps and the notes, as lengths over time
    for (let i = 0; i < 3; i++)
      watch(() => S()?.blocks[i], (v, o) => {
        if (v === undefined || o === undefined || v === o) return;
        logEdit(`${taskId}:attempt-${i}`, "attempt_edit", () => {
          const s = S();
          return { taskId, step: i + 1, chars: (s?.blocks[i] ?? "").trim().length, attemptChars: s ? attemptChars(s) : 0 };
        });
      });
    watch(() => S()?.notes, (v, o) => {
      if (v === undefined || o === undefined || v === o) return;
      logEdit(`${taskId}:notes`, "notes_edit", () => ({ taskId, chars: (S()?.notes ?? "").trim().length }));
    });

    // "% done by me", whenever it changes
    watch(() => {
      const s = S();
      const c = content();
      return s?.started && c ? shareByYou(s, c) : null;
    }, (pct, old) => {
      if (pct !== null && pct !== old) track("share_changed", { taskId, pct });
    });
  }

  // ── Panels and dialogs ────────────────────────────────────────────────────────────────
  const { open: assistOpen } = useAssistDialog();
  let budgetAtOpen: number | null = null;
  const currentSession = () => {
    const id = router.currentRoute.value.params.id;
    return typeof id === "string" ? app.state.value.sessions[id] : undefined;
  };
  watch(assistOpen, (v) => {
    const s = currentSession();
    if (v) {
      budgetAtOpen = s?.budget ?? null;
      track("hint_settings_opened", { taskId: s?.taskId, budget: budgetAtOpen });
    } else track("hint_settings_closed", { taskId: s?.taskId, changed: !!s && s.budget !== budgetAtOpen, budget: s?.budget });
  });
  const { open: tutorOpen } = useTutorPanel();
  watch(tutorOpen, (v) => track(v ? "tutor_panel_opened" : "tutor_panel_closed", { taskId: currentSession()?.taskId }));

  // ── The page: visibility, focus, idle, typing, copy and paste ─────────────────────────
  const fieldOf = (el: EventTarget | null) => {
    const e = el as HTMLElement | null;
    if (!e || !(e instanceof HTMLElement)) return "page";
    if (e.id) return e.id;
    return e.getAttribute("aria-label") || e.getAttribute("name") || e.tagName.toLowerCase();
  };
  const isTextField = (el: EventTarget | null) => el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && /^(text|search|email|number|)$/.test(el.type));

  document.addEventListener("visibilitychange", () => track(document.visibilityState === "visible" ? "tab_visible" : "tab_hidden"));
  window.addEventListener("blur", () => track("window_blur"));
  window.addEventListener("focus", () => track("window_focus"));

  let lastActivity = Date.now();
  let idle = false;
  const activity = () => {
    lastActivity = Date.now();
    if (idle) {
      idle = false;
      track("idle_end");
    }
  };
  for (const type of ["pointerdown", "pointermove", "keydown", "wheel", "scroll", "touchstart"])
    window.addEventListener(type, activity, { passive: true, capture: true });
  setInterval(() => {
    if (!idle && document.visibilityState === "visible" && Date.now() - lastActivity >= IDLE_AFTER_MS) {
      idle = true;
      // Idle began at the last input, not when it was noticed
      track("idle_start", undefined, lastActivity);
    }
  }, 5_000);

  document.addEventListener(
    "keydown",
    (e) => {
      if (!isTextField(e.target) || e.isComposing) return;
      const f = fieldOf(e.target);
      const counts = study.state.value.keystrokes;
      if (study.ended.value) return;
      if (e.key.length === 1 || e.key === "Enter") counts[f] = (counts[f] ?? 0) + 1;
      else if (e.key === "Backspace" || e.key === "Delete") counts[`${f}:delete`] = (counts[`${f}:delete`] ?? 0) + 1;
    },
    true,
  );
  document.addEventListener(
    "paste",
    (e) => {
      const text = e.clipboardData?.getData("text/plain") ?? "";
      track("paste", { field: fieldOf(e.target), chars: text.length, text: text.slice(0, 2000) });
    },
    true,
  );
  const onCopy = (kind: string) => () => {
    const sel = document.getSelection();
    const active = document.activeElement;
    let text = sel?.toString() ?? "";
    if (!text && (active instanceof HTMLTextAreaElement || active instanceof HTMLInputElement))
      text = active.value.slice(active.selectionStart ?? 0, active.selectionEnd ?? 0);
    const node = sel?.anchorNode instanceof Element ? sel.anchorNode : sel?.anchorNode?.parentElement;
    const from = node?.closest("[aria-label='Exercise'], [aria-label='The exercise']") ? "exercise" : node?.closest("[aria-label='Tutor'], [aria-label='Chat with the tutor']") ? "tutor" : fieldOf(active);
    track(kind, { from, chars: text.length, text: text.slice(0, 500) });
  };
  document.addEventListener("copy", onCopy("copy"), true);
  document.addEventListener("cut", onCopy("cut"), true);

  window.addEventListener("error", (e) => track("js_error", { message: String(e.message).slice(0, 300) }));
  window.addEventListener("unhandledrejection", (e) => track("js_error", { message: String((e.reason as Error)?.message ?? e.reason).slice(0, 300) }));

  window.addEventListener("pagehide", () => {
    flushEdits();
    track("page_unload");
    save();
  });
});
