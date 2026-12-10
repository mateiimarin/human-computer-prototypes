import { askJson, clip, describeTask, TUTOR_RULES } from "../../utils/claude";
import { fail, readTaskBody, transcript } from "../../utils/request";

type Mode = "chat" | "check" | "start" | "notation";

const tasks: Record<Mode, (about: number | null, message: string) => string> = {
  chat: (_, message) => `The student just wrote to you:\n"""${message}"""\nReply as the tutor.`,
  check: (about) =>
    `The student pressed "Check my step" for step ${(about ?? 0) + 1}. Say whether that step holds as written. ` +
    `If something is wrong, missing or circular, name where it goes wrong and ask one question that points at it; do not write the fix. ` +
    `If it holds, say so in one sentence and ask what the next step needs. If the step is empty, say so and ask what they would try there.`,
  start: () =>
    `The student pressed "I don't know where to start". Give them one concrete thing to look at first, as a question. ` +
    `Do not write the first step for them.`,
  notation: (about) =>
    `The student pressed "Explain this notation"${about !== null ? ` while working on step ${about + 1}` : ""}. ` +
    `Explain the notation in the exercise that a student might find unclear (symbols, indices, what the given lines say), in at most four short sentences. ` +
    `Explain what the notation means, not how to use it to solve the exercise.`,
};

const schema = {
  type: "object",
  properties: {
    text: { type: "string", description: "The tutor's reply shown to the student." },
    step: { type: "integer", description: "The step (1-3) the reply sends the student back to, or 0 for none." },
    locked: { type: "boolean", description: "True only if the student asked for the full answer and you withheld it." },
  },
  required: ["text", "step", "locked"],
  additionalProperties: false,
};

export default defineEventHandler(async (event) => {
  const { body, content, blocks, history } = await readTaskBody(event);
  const mode: Mode = body.mode in tasks ? body.mode : "chat";
  const about = Number.isInteger(body.about) && body.about >= 0 && body.about < content.steps.length ? (body.about as number) : null;

  const prompt = [
    describeTask(content, blocks),
    "",
    "Conversation so far:",
    transcript(history),
    "",
    tasks[mode](about, clip(body.message, 1500)),
  ].join("\n");

  // Checking a step needs careful maths; the other replies are short questions
  const effort = mode === "check" ? "medium" : "low";
  const res = await askJson<{ text: string; step: number; locked: boolean }>({ system: TUTOR_RULES, prompt, schema, effort });
  if (!res.ok) return fail(event, res.status, res.error);
  const out = res.data;
  if (!out.text?.trim()) return fail(event, 502, "The AI sent an empty reply.");
  const step = out.step >= 1 && out.step <= content.steps.length ? out.step - 1 : null;
  return { text: out.text.trim(), step, locked: !!out.locked };
});
