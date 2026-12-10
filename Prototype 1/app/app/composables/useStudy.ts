import type { VariantId } from "~/lib/variants";
import { DEFAULT_VARIANT } from "~/lib/variants";
import { APP_STORAGE_KEY, newStudyCode, STUDY_STORAGE_KEY } from "~/lib/study";

/** One logged interaction. `t` is milliseconds since the app was first opened in this tab (wall clock). */
export interface StudyEvent {
  t: number;
  type: string;
  /** The route the participant was on. */
  path?: string;
  data?: Record<string, unknown>;
}

export type EndReason = "finished" | "ended-early";

export interface StudyState {
  /** Short code the participant can quote in the questionnaire. */
  code: string;
  variant: VariantId;
  /** Epoch ms when the app was first opened in this tab: the zero of every event's `t`. */
  openedAt: number;
  /** When the participant pressed "Start" on the welcome screen. */
  startedAt: number | null;
  endedAt: number | null;
  endReason: EndReason | null;
  events: StudyEvent[];
  /** Keystrokes per input field (by element id), counted rather than logged one by one. */
  keystrokes: Record<string, number>;
}

export function createStudy(variant: VariantId = DEFAULT_VARIANT, now = Date.now()): StudyState {
  return { code: newStudyCode(), variant, openedAt: now, startedAt: null, endedAt: null, endReason: null, events: [], keystrokes: {} };
}

/** Run just before the study ends, while events can still be logged (the app is client-only, so one list is fine). */
const beforeEnd: (() => void)[] = [];
export function onBeforeStudyEnd(fn: () => void) {
  beforeEnd.push(fn);
}

/**
 * The study's interaction log. `track` appends an event; most events are logged automatically by
 * `plugins/study.client.ts`, which watches the session state, the route and the page. Components only call
 * `track` for things that leave no trace in the state.
 */
export function useStudy() {
  const state = useState<StudyState>("study", () => createStudy());
  const router = useRouter();
  const app = useApp();
  const { id: variantId } = useVariant();

  /** Logs an event. Nothing is logged once the study has ended, so the exported data stays final. */
  function track(type: string, data?: Record<string, unknown>, at = Date.now()) {
    const st = state.value;
    if (st.endedAt !== null) return;
    const ev: StudyEvent = { t: Math.max(0, at - st.openedAt), type, path: router.currentRoute.value.path };
    if (data && Object.keys(data).length) ev.data = data;
    st.events.push(ev);
  }

  function start() {
    if (state.value.startedAt === null) {
      state.value.startedAt = Date.now();
      track("study_started");
    }
  }

  function end(reason: EndReason) {
    if (state.value.endedAt !== null) return;
    for (const fn of beforeEnd) fn();
    track("study_ended", { reason });
    state.value.endReason = reason;
    state.value.endedAt = Date.now();
  }

  /** Clears the study and every exercise in this tab, for the next participant. */
  function reset() {
    state.value = createStudy(variantId.value);
    app.state.value.sessions = {};
    try {
      sessionStorage.removeItem(STUDY_STORAGE_KEY);
      sessionStorage.removeItem(APP_STORAGE_KEY);
    } catch {
      /* ignore */
    }
    track("app_opened", { visible: true, focused: true, reset: true });
  }

  const started = computed(() => state.value.startedAt !== null);
  const ended = computed(() => state.value.endedAt !== null);

  return { state, track, start, end, reset, started, ended };
}
