import type { ExplainBackFeedback, Session } from "~/data/types";
import type { TaskContent } from "~/data/types";
import { applyAiReview, failReview, type AiReview } from "~/domain/session";

export type TutorMode = "chat" | "check" | "start" | "notation";
export interface TutorAnswer {
  text: string;
  step: number | null;
  locked: boolean;
}

export type AiResponse<T> = { data: T; error?: undefined } | { data?: undefined; error: string };

/**
 * Calls the Claude-backed endpoints in `server/api/ai`. Every call resolves to the data, or to an error message
 * to show the student (no key on the server, the AI unreachable, a network failure).
 */
export function useAi() {
  const { track } = useStudy();
  async function request<T>(path: string, body: Record<string, unknown>): Promise<AiResponse<T>> {
    try {
      return { data: await $fetch<T>(path, { method: "POST", body, timeout: 70_000 }) };
    } catch (e) {
      const err = e as { data?: { error?: string }; statusCode?: number };
      if (err.data?.error) return { error: err.data.error };
      return { error: err.statusCode ? `The server returned an error (${err.statusCode}).` : "The server could not be reached. Check your connection." };
    }
  }
  /** Every AI call is timed for the user study (endpoint, latency, success). */
  async function post<T>(path: string, body: Record<string, unknown>): Promise<AiResponse<T>> {
    const started = Date.now();
    const res = await request<T>(path, body);
    track("ai_call", { taskId: body.taskId, endpoint: path.split("/").pop(), mode: body.mode, ok: res.error === undefined, ms: Date.now() - started, error: res.error }, started);
    return res;
  }

  /** The recent chat, as context. Take it before adding the message being sent. */
  const history = (s: Session) => s.chat.slice(-16).map((m) => ({ role: m.role, text: m.kind === "hint" ? `Hint ${m.hint}: ${m.text}` : m.text }));

  return {
    history,
    tutor: (s: Session, mode: TutorMode, message: string, about: number | null, past = history(s)) =>
      post<TutorAnswer>("/api/ai/tutor", { taskId: s.taskId, mode, message, about, blocks: s.blocks, history: past }),
    hint: (s: Session, n: number, past = history(s)) =>
      post<{ text: string }>("/api/ai/hint", { taskId: s.taskId, n, blocks: s.blocks, history: past }),
    /** Feedback on the "Explain it back" explanation, judged against the exercise and the final attempt. */
    explainBack: (s: Session, explanation: string) =>
      post<ExplainBackFeedback>("/api/ai/explain-back", { taskId: s.taskId, explanation, blocks: s.blocks }),
    /** Reviews attempt `version` in the background; the review screen waits for it to stop being pending. */
    reviewAttempt(s: Session, content: TaskContent, version: number) {
      const r = s.reviews.find((x) => x.version === version);
      if (!r) return;
      r.pending = true;
      r.error = undefined;
      post<AiReview>("/api/ai/review", { taskId: s.taskId, blocks: [...r.blocks] }).then((res) =>
        res.error !== undefined ? failReview(s, version, res.error) : applyAiReview(s, content, version, res.data),
      );
    },
  };
}
