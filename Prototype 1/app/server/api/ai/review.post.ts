import { askJson, describeTask } from "../../utils/claude";
import { fail, readTaskBody } from "../../utils/request";

const RULES = `You review a student's written solution in "Attempt First", a study app where students do the thinking.
You give feedback, not a grade and not a solution.

- You are given a worked reference solution. Use it to judge each step accurately; never quote or reveal it.
  Work that is correct but done differently from the reference is still correct.
- Check the steps in order. Find the FIRST step that has a real problem: a wrong result, a missing case (for example an
  unhandled branch, or a hypothesis stated for the wrong case), a claim too weak to prove what is needed, or reasoning too vague to follow.
  Small notation slips that don't change the result are not problems.
- An empty step is a problem ("missing").
- Steps after the first problem depend on it; you don't judge them.
- If every step is present, correct and complete, the outcome is "clear".
- Never write the corrected step, the missing result or the answer. Describe what is wrong and ask a question that points at it.
- Never state a result the student hasn't written: no finished formulas, values or proof steps.
- Write every formula in LaTeX between single $ signs, e.g. $T(k+1)$. Never use $$ or \\( \\). Plain sentences, no lists.`;

const schema = {
  type: "object",
  properties: {
    outcome: { type: "string", enum: ["clear", "issue"] },
    gapStep: { type: "integer", description: "The first step with a problem (1-3), or 0 when the outcome is clear." },
    title: { type: "string", description: "A short heading for the problem, phrased as a question. Empty when clear." },
    detail: { type: "string", description: "One or two sentences on what is wrong, without the fix. Empty when clear." },
    prompt: { type: "string", description: "One question that points at the problem without resolving it. Empty when clear." },
    revisit: { type: "string", description: "A short phrase 'Step label: what to revisit'. Empty when clear." },
    supported: {
      type: "array",
      items: { type: "string" },
      description: "One short sentence per step (in order) on what that step does correctly. Use an empty string for steps at or after the problem.",
    },
  },
  required: ["outcome", "gapStep", "title", "detail", "prompt", "revisit", "supported"],
  additionalProperties: false,
};

interface Out {
  outcome: "clear" | "issue";
  gapStep: number;
  title: string;
  detail: string;
  prompt: string;
  revisit: string;
  supported: string[];
}

export default defineEventHandler(async (event) => {
  const { content, blocks } = await readTaskBody(event);
  const g = content.gap;
  const prompt = [
    describeTask(content, blocks),
    "",
    "Style example of feedback for a different attempt at this exercise (match the tone and length, not the content):",
    `title: ${g.title}\ndetail: ${g.detail}\nprompt: ${g.prompt}\nrevisit: ${g.revisit}\nsupported: ${content.supported.join(" | ")}`,
    "",
    "Review the student's attempt above.",
  ].join("\n");

  const res = await askJson<Out>({ system: RULES, prompt, schema, effort: "medium" });
  if (!res.ok) return fail(event, res.status, res.error);
  const out = res.data;
  if (out.outcome !== "clear" && out.outcome !== "issue") return fail(event, 502, "The AI's review could not be read.");

  const n = content.steps.length;
  const supported = content.steps.map((_, i) => out.supported?.[i]?.trim() || content.supported[i]!);
  if (out.outcome === "clear" || !(out.gapStep >= 1 && out.gapStep <= n) || !out.title.trim())
    return { outcome: "clear" as const, gap: null, supported };
  return {
    outcome: "issue" as const,
    gap: {
      step: out.gapStep - 1,
      title: out.title.trim(),
      detail: out.detail.trim(),
      prompt: out.prompt.trim(),
      revisit: out.revisit.trim() || `${content.steps[out.gapStep - 1]!.label}: revisit this step`,
    },
    supported,
  };
});
