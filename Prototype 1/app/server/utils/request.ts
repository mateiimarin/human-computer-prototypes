import type { H3Event } from "h3";
import { contentFor } from "../../app/data/content";
import { clip } from "./claude";

export interface ChatLine {
  role: "you" | "tutor";
  text: string;
}

/** Reads the parts of a request every AI endpoint shares, with sizes capped. */
export async function readTaskBody(event: H3Event) {
  const body = (await readBody(event)) ?? {};
  const content = contentFor(String(body.taskId ?? ""));
  if (!content) throw createError({ statusCode: 400, statusMessage: "Unknown exercise" });
  const blocks = Array.isArray(body.blocks) ? body.blocks.slice(0, content.steps.length).map((b: unknown) => clip(b, 3000)) : [];
  const history: ChatLine[] = Array.isArray(body.history)
    ? body.history.slice(-16).map((m: { role?: string; text?: unknown }) => ({ role: m?.role === "you" ? "you" : "tutor", text: clip(m?.text, 1200) }))
    : [];
  return { body, content, blocks, history };
}

export function transcript(history: ChatLine[]) {
  if (!history.length) return "No conversation yet.";
  return history.map((m) => `${m.role === "you" ? "Student" : "Tutor"}: ${m.text}`).join("\n");
}

/** The model said nothing usable: the client falls back to prepared content. */
export function unavailable(event: H3Event) {
  setResponseStatus(event, 503);
  return { fallback: true };
}
