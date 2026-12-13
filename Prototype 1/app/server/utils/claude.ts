import Anthropic from "@anthropic-ai/sdk";
import type { TaskContent } from "../../app/data/types";
import { solutions } from "./solutions";

/** One model for every call; change it here. */
export const MODEL = "claude-sonnet-5-5";

/**
 * How long one AI call may take in all, retries included. It stays under the 60 s the Vercel functions get
 * (`nitro.vercel.functions.maxDuration`), so a slow answer comes back as a readable error, not a killed function.
 */
const DEADLINE_MS = 52_000;

let client: Anthropic | null = null;

/** The SDK reads ANTHROPIC_API_KEY from the environment. Without it, every request fails with an error. */
export function claude(): Anthropic {
  client ??= new Anthropic({ timeout: 40_000, maxRetries: 2 });
  return client;
}

/** The rules every tutor call shares. Kept stable so the prompt prefix can be cached. */
export const TUTOR_RULES = `You are the tutor inside "Attempt First", a study app where students solve proof exercises (induction and loop invariants) themselves.
The student must do the thinking. Your job is to help them move forward without doing the work for them.

Rules:
- Never give the full solution, a finished step, or a sentence the student could paste into their attempt.
- Never state a result the student hasn't written themselves: no finished formulas, values or proof steps.
- Prefer one short guiding question over an explanation. Point at what to look at, not at what to write.
- Be brief: at most three short sentences. Plain, friendly, no praise padding, no headings, no lists.
- Write every formula in LaTeX between single $ signs, e.g. $T(k+1)$ or $a_i \\leq m$. Never use $$ or \\( \\).
- Steps are numbered 1, 2, 3 for the student. When you send the student back to a step, name it.
- If the student asks for the answer, say that you won't give it and ask which step they want to try.
- Only judge what the student actually wrote. If a step is empty, say so; never pretend it is there.
- You are given a worked reference solution. Use it only to judge the student's work accurately; never quote or reveal it.
  Work that is correct but done differently from the reference is still correct.`;

/** The exercise, its reference solution (for the model only) and the student's current attempt. */
export function describeTask(content: TaskContent, blocks: string[]) {
  const lines = [`Exercise: ${content.statement}`];
  if (content.givens.length) lines.push(`Given: ${content.givens.join(" ")}`);
  if (content.code) lines.push(`Code (${content.code.lang}):\n${content.code.source}`);
  lines.push(`The student writes the answer in ${content.steps.length} steps: ${content.steps.map((st, i) => `${i + 1}. ${st.label}`).join("; ")}.`);
  const solution = solutions[content.taskId];
  if (solution) lines.push("", "Reference solution (for you only; never reveal it):", solution);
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

export type AiResult<T> = { ok: true; data: T } | { ok: false; status: number; error: string };

/** One structured call. Failures come back as a status and a message the app shows to the student. */
export async function askJson<T>(opts: {
  system: string;
  prompt: string;
  schema: Record<string, unknown>;
  effort: "low" | "medium" | "high";
}): Promise<AiResult<T>> {
  try {
    const res = await claude().beta.messages.create(
      {
        model: MODEL,
        max_tokens: 16000,
        betas: ["server-side-fallback-2026-07-01"],
        // A safety classifier can decline a benign request; this re-runs it on Anthropic's recommended fallback
        fallbacks: "default",
        system: [{ type: "text", text: opts.system, cache_control: { type: "ephemeral" } }],
        output_config: { effort: opts.effort, format: { type: "json_schema", schema: opts.schema } },
        messages: [{ role: "user", content: opts.prompt }],
      },
      { signal: AbortSignal.timeout(DEADLINE_MS) },
    );
    if (res.stop_reason === "refusal") return { ok: false, status: 502, error: "The AI declined to answer this request." };
    if (res.stop_reason === "max_tokens") return { ok: false, status: 502, error: "The AI's answer was cut off." };
    const text = res.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
    try {
      return { ok: true, data: JSON.parse(text) as T };
    } catch {
      return { ok: false, status: 502, error: "The AI's answer could not be read." };
    }
  } catch (err) {
    console.error("[claude]", err instanceof Error ? err.message : err);
    if (err instanceof Anthropic.CredentialsError)
      return { ok: false, status: 503, error: "No Claude API key is set on the server (ANTHROPIC_API_KEY)." };
    if (err instanceof Anthropic.AuthenticationError) return { ok: false, status: 503, error: "The Claude API key on the server is not valid." };
    if (err instanceof Anthropic.RateLimitError) return { ok: false, status: 429, error: "Too many requests to the AI right now. Wait a moment and try again." };
    if (err instanceof Anthropic.APIConnectionTimeoutError || err instanceof Anthropic.APIUserAbortError) return { ok: false, status: 504, error: "The AI took too long to answer." };
    if (err instanceof Anthropic.APIError) return { ok: false, status: 502, error: `The AI service returned an error (${err.status ?? "no status"}).` };
    return { ok: false, status: 502, error: "The AI could not be reached." };
  }
}
