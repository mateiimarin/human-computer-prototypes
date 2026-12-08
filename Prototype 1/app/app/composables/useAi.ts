import type { Session } from "~/data/types";
import type { AiReview } from "~/domain/session";

export type TutorMode = "chat" | "check" | "start" | "notation";
export interface TutorAnswer {
  text: string;
  step: number | null;
  locked: boolean;
}

/**
 * Calls the Claude-backed endpoints in `server/api/ai`. Every call resolves to null when the AI is not available
 * (no API key configured, network or model error); the caller then uses the prepared content instead.
 */
export function useAi() {
  /** "live" once a call succeeded, "offline" once one failed; shown under the tutor chat. */
  const status = useState<"unknown" | "live" | "offline">("ai-status", () => "unknown");

  async function post<T>(path: string, body: Record<string, unknown>): Promise<T | null> {
    try {
      const res = await $fetch<T>(path, { method: "POST", body });
      status.value = "live";
      return res;
    } catch {
      status.value = "offline";
      return null;
    }
  }

  /** The recent chat, as context. Take it before adding the message being sent. */
  const history = (s: Session) => s.chat.slice(-16).map((m) => ({ role: m.role, text: m.kind === "hint" ? `Hint ${m.hint}: ${m.text}` : m.text }));

  return {
    status,
    history,
    tutor: (s: Session, mode: TutorMode, message: string, about: number | null, past = history(s)) =>
      post<TutorAnswer>("/api/ai/tutor", { taskId: s.taskId, mode, message, about, blocks: s.blocks, history: past }),
    hint: (s: Session, n: number, past = history(s)) =>
      post<{ text: string }>("/api/ai/hint", { taskId: s.taskId, n, blocks: s.blocks, history: past }),
    review: (s: Session, blocks: string[]) => post<AiReview>("/api/ai/review", { taskId: s.taskId, blocks }),
  };
}
