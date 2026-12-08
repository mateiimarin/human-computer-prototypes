import { askJson, describeTask, TUTOR_RULES } from "../../utils/claude";
import { fail, readTaskBody, transcript } from "../../utils/request";

const schema = {
  type: "object",
  properties: { text: { type: "string", description: "The hint, one or two sentences." } },
  required: ["text"],
  additionalProperties: false,
};

export default defineEventHandler(async (event) => {
  const { body, content, blocks, history } = await readTaskBody(event);
  const n = Math.min(Math.max(1, Number(body.n) || 1), content.hints.length);

  const prompt = [
    describeTask(content, blocks),
    "",
    "Conversation so far:",
    transcript(history),
    "",
    `The student has unlocked hint ${n} of at most ${content.hints.length}. Hints get more specific as the number grows, ` +
      `but even the last one never gives the finished step. Write hint ${n} as one or two sentences, aimed at the first place ` +
      `where their attempt is stuck or wrong. It should be about as specific as this prepared reference hint ${n}: ` +
      `"${content.hints[n - 1]}". Do not repeat a hint already given in the conversation.`,
  ].join("\n");

  const res = await askJson<{ text: string }>({ system: TUTOR_RULES, prompt, schema, effort: "low" });
  if (!res.ok) return fail(event, res.status, res.error);
  if (!res.data.text?.trim()) return fail(event, 502, "The AI sent an empty hint.");
  return { text: res.data.text.trim() };
});
