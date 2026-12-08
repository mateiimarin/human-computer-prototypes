import Anthropic from "@anthropic-ai/sdk";
import type { TaskContent } from "../../app/data/types";

/** One model for every call; change it here. */
export const MODEL = "claude-opus-5-5";

let client: Anthropic | null = null;

/**
 * The SDK reads ANTHROPIC_API_KEY from the environment. Without it, requests fail at once (no network call)
 * and the app uses its prepared replies.
 */
export function claude(): Anthropic {
  client ??= new Anthropic({ timeout: 55_000, maxRetries: 1 });
  return client;
}

/** The rules every tutor call shares. Kept stable so the prompt prefix can be cached. */
export const TUTOR_RULES = `You are the tutor inside "Attempt First", a study app where students solve proof exercises themselves.
The student must do the thinking. Your job is to help them move forward without doing the work for them.

Rules:
- Never give the full solution, a finished step, or a sentence the student could paste into their attempt.
- Prefer one short guiding question over an explanation. Point at what to look at, not at what to write.
- Be brief: at most three short sentences. Plain, friendly, no praise padding, no headings, no lists.
- Write maths between single $ signs, e.g. $T(k+1)$. Write code identifiers in backticks.
- Steps are numbered 1, 2, 3 for the student. When you send the student back to a step, name it.
- If the student asks for the answer or the proof, say that you won't give it and ask which step they want to try.
- Only judge what the student actually wrote. If a step is empty, say so; never pretend it is there.`;

/** The exercise and the student's current attempt, written out for the model. */
export function describeTask(content: TaskContent, blocks: string[]) {
  const lines = [`Exercise: ${content.statement}`];
  if (content.givens.length) lines.push(`Given: ${content.givens.join("; ")}`);
  if (content.code) lines.push(`Code (${content.code.lang}):\n${content.code.source}`);
  lines.push("", "The student's attempt so far:");
  content.steps.forEach((st, i) => {
    const text = blocks[i]?.trim();
    lines.push(`Step ${i + 1} (${st.label}): ${text ? text : "(empty)"}`);
  });
  return lines.join("\n");
}

/** Limits what a browser can send, so a public link can't be used to run arbitrary long prompts. */
export function clip(text: unknown, max = 2000) {
  return typeof text === "string" ? text.slice(0, max) : "";
}

/**
 * One structured call. Returns the parsed JSON, or null when the API is not configured or fails;
 * the app then falls back to its prepared content.
 */
export async function askJson<T>(opts: {
  system: string;
  prompt: string;
  schema: Record<string, unknown>;
  effort: "low" | "medium" | "high";
}): Promise<T | null> {
  try {
    const res = await claude().beta.messages.create({
      model: MODEL,
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      // A safety classifier can decline a benign request; this re-runs it on Anthropic's recommended fallback
      fallbacks: "default",
      system: [{ type: "text", text: opts.system, cache_control: { type: "ephemeral" } }],
      output_config: { effort: opts.effort, format: { type: "json_schema", schema: opts.schema } },
      messages: [{ role: "user", content: opts.prompt }],
    });
    if (res.stop_reason === "refusal" || res.stop_reason === "max_tokens") return null;
    const text = res.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
    return JSON.parse(text) as T;
  } catch (err) {
    if (err instanceof Anthropic.AuthenticationError) console.error("[claude] invalid ANTHROPIC_API_KEY");
    else if (err instanceof Anthropic.RateLimitError) console.error("[claude] rate limited");
    else if (err instanceof Anthropic.APIError) console.error(`[claude] API error ${err.status}: ${err.message}`);
    else console.error("[claude] request failed (is ANTHROPIC_API_KEY set?):", err instanceof Error ? err.message : err);
    return null;
  }
}
