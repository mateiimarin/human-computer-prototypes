import { askJson, clip, describeTask } from "../../utils/claude";
import { fail, readTaskBody } from "../../utils/request";

const RULES = `You give feedback in "Attempt First", a study app where students do the thinking.
After finishing an exercise, the student explained the approach back in their own words, from memory, without seeing
their attempt. Say what their explanation covers and the most important thing it misses or gets wrong.

- You are given a worked reference solution and the student's final attempt. Judge the explanation against the method:
  what the proof sets up, how each step follows from the one before, and why that settles the claim. Exact formulas are not needed in an explanation.
- "covered": one to three short sentences, each naming one part of the method the explanation gets right.
  An empty list if it gets nothing right.
- "hasGap", "gapTitle", "gapDetail": the single most important part that is missing or wrong. hasGap is false, and the
  other two empty, when the explanation covers the method. Describe it without giving the answer.
- Never state a result the student hasn't written: no finished formulas, values or proof steps.
- Write every formula in LaTeX between single $ signs, e.g. $T(k+1)$. Never use $$ or \\\\( \\\\). Plain sentences, no lists.`;

const schema = {
  type: "object",
  properties: {
    covered: { type: "array", items: { type: "string" }, description: "Short sentences on what the explanation gets right." },
    hasGap: { type: "boolean", description: "True when an important part of the method is missing or wrong." },
    gapTitle: { type: "string", description: "A short heading for what is missing, phrased as a question. Empty when hasGap is false." },
    gapDetail: { type: "string", description: "One or two sentences on what is missing or wrong, without the answer. Empty when hasGap is false." },
  },
  required: ["covered", "hasGap", "gapTitle", "gapDetail"],
  additionalProperties: false,
};

interface Out {
  covered: string[];
  hasGap: boolean;
  gapTitle: string;
  gapDetail: string;
}

export default defineEventHandler(async (event) => {
  const { body, content, blocks } = await readTaskBody(event);
  const explanation = clip(body.explanation, 3000).trim();
  if (!explanation) return fail(event, 400, "Write an explanation first.");

  const prompt = [
    describeTask(content, blocks),
    "",
    "The student's explanation of the approach, written from memory:",
    `"""${explanation}"""`,
    "",
    "Give your feedback on this explanation.",
  ].join("\n");

  const res = await askJson<Out>({ system: RULES, prompt, schema, effort: "low" });
  if (!res.ok) return fail(event, res.status, res.error);
  const covered = (Array.isArray(res.data.covered) ? res.data.covered : []).map((c) => String(c).trim()).filter(Boolean).slice(0, 3);
  const d = res.data;
  const gap = d.hasGap && d.gapTitle?.trim() ? { title: d.gapTitle.trim(), detail: String(d.gapDetail ?? "").trim() } : null;
  return { covered, gap };
});
