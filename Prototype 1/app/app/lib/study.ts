import { tasks } from "../data/exercises";
import { variants, type VariantId } from "./variants";

/**
 * User-study settings (Milestone 4). The app collects interaction data in the participant's browser only; nothing
 * is sent to a server. The end screen hands the data over as a JSON file or on the clipboard.
 */

/** Bumped when the shape of the exported data changes, so analysis scripts can tell versions apart. */
export const STUDY_SCHEMA_VERSION = 1;

/**
 * Link to the post-study questionnaire. Leave empty to hide the button; the screens then tell participants
 * to use the link they were sent.
 */
export const GOOGLE_FORM_URL = "";

/** sessionStorage keys: the study and the app state survive a reload in the same tab, and nothing outlives it. */
export const STUDY_STORAGE_KEY = "attempt-first:study";
export const APP_STORAGE_KEY = "attempt-first:app";

/** No input for this long counts as idle (subtracted from "active" time). */
export const IDLE_AFTER_MS = 60_000;

/** Attempt and notes edits are logged at most this often per field; the first and the final edit are always logged. */
export const EDIT_LOG_INTERVAL_MS = 5_000;

/** The one exercise a participant in this variant works on. */
export function studyTaskId(variant: VariantId): string {
  const v = variants[variant] as { taskId?: string };
  return v.taskId && tasks.some((t) => t.id === v.taskId) ? v.taskId : tasks[0]!.id;
}

/** A short code the participant can quote in the questionnaire, so answers and interaction data can be matched. */
export function newStudyCode(): string {
  const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
}
