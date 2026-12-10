<script setup lang="ts">
import { AlertTriangle, ArrowLeft, ArrowRight, Check, CornerDownRight, Flag, Lightbulb, Loader2, PencilLine, Repeat2, RotateCcw } from "@lucide/vue";
import type { Confidence } from "~/data/types";
import { discardFailedReview, explainIssue, failReview, hasOpenGap, isStale, latestReview, markRevised, reviewGap, reviewSupported } from "~/domain/session";

const confidenceOptions: { value: Confidence; label: string }[] = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
];

definePageMeta({ layout: "session" });
const app = useApp();
const id = useTaskId();
const s = useSession();
const content = useTaskContent();
const task = computed(() => app.task(id.value)!);
useHead({ title: computed(() => `Review · ${task.value.title}`) });

const r = computed(() => latestReview(s.value)!);
const open = computed(() => hasOpenGap(s.value));
const stale = computed(() => isStale(s.value));
const earlier = computed(() => s.value.reviews.slice(0, -1).filter((x) => x.explained).at(-1));
const finishOpen = ref(false);
const gap = computed(() => reviewGap(r.value, content.value));
const supported = computed(() => reviewSupported(r.value, content.value));
const gapStep = computed(() => gap.value.step);
const canRevise = computed(() => r.value.explained || !!s.value.explainDraft.trim());

/* Labelled wait while the review is prepared */
const analysing = ref(s.value.seenReview < (r.value?.version ?? 0));
const stage = ref(0);
const stageLabels = computed(() => [
  ...content.value.steps.map((st) => `Checking ${st.label.toLowerCase()}`),
  "Writing the feedback",
]);
const ai = useAi();

/** Shows the progress until the AI review is in (or failed), then the result or the error. */
async function analyse() {
  analysing.value = true;
  for (let i = 0; i < stageLabels.value.length; i++) {
    stage.value = i;
    await new Promise((res) => setTimeout(res, 750));
  }
  const started = Date.now();
  while (r.value?.pending && Date.now() - started < 80_000) await new Promise((res) => setTimeout(res, 250));
  if (r.value?.pending) failReview(s.value, r.value.version, "The AI took too long to answer.");
  stage.value = stageLabels.value.length;
  await new Promise((res) => setTimeout(res, 350));
  if (!r.value.error) s.value.seenReview = r.value.version;
  analysing.value = false;
}
onMounted(() => {
  if (analysing.value) analyse();
});
function retry() {
  ai.reviewAttempt(s.value, content.value, r.value.version);
  analyse();
}
/** A failed review isn't kept: leaving it returns to the attempt, which can be submitted again. */
async function backAfterError() {
  await navigateTo(`/task/${id.value}/work`);
}
onBeforeRouteLeave(() => {
  if (s.value && discardFailedReview(s.value)) s.value.phase = "work";
});

function editExplanation() {
  s.value.explainDraft = r.value.explanation;
  s.value.explainConfidenceDraft = r.value.confidence;
  r.value.explained = false;
  nextTick(() => document.getElementById("explanation")?.focus());
}
/** The explanation comes first: saving it is what opens the way back into the attempt. */
async function revise() {
  if (!r.value.explained && !explainIssue(s.value, s.value.explainDraft, s.value.explainConfidenceDraft)) return;
  s.value.explainDraft = "";
  s.value.explainConfidenceDraft = null;
  markRevised(s.value, gapStep.value);
  s.value.focusStep = gapStep.value;
  s.value.phase = "work";
  await navigateTo(`/task/${id.value}/work`);
}
async function toReflection() {
  s.value.phase = "reflect";
  await navigateTo(`/task/${id.value}/reflect`);
}
</script>

<template>
  <div v-if="s && r && content" class="mx-auto w-full max-w-[860px] px-5 pt-6 sm:px-6 sm:pt-10">
    <AnimatePresence mode="wait" :initial="false">
      <!-- ANALYSING -->
      <Motion v-if="analysing" key="wait" :initial="{ opacity: 0, y: 20 }" :animate="{ opacity: 1, y: 0 }" :exit="{ opacity: 0, y: -16 }" :transition="{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }" class="mx-auto max-w-md pt-12 pb-24 sm:pt-24">
        <div class="relative mx-auto grid size-24 place-items-center">
          <span class="bg-primary/40 absolute inset-0 animate-ping rounded-[2rem]" />
          <span class="bg-primary relative grid size-24 place-items-center rounded-[2rem] shadow-glow"><PencilLine class="size-10" /></span>
        </div>
        <h1 class="font-display mt-8 text-center text-4xl leading-tight font-bold">Reviewing attempt {{ r.version }}</h1>
        <p class="text-muted-foreground mt-2 text-center">Checking each step you wrote.</p>
        <UiTrace class="mx-auto mt-10 max-w-xs gap-4">
          <div v-for="(label, i) in stageLabels" :key="label" class="flex">
            <UiTraceLine :status="i === stage ? 'running' : i > stage ? 'pending' : undefined" class="text-base">
              <UiTraceIcon>
                <Check v-if="i < stage" class="text-forest" :stroke-width="3" />
                <Loader2 v-else-if="i === stage" class="animate-spin" />
                <span v-else class="bg-foreground/25 size-1.5 rounded-full" />
              </UiTraceIcon>
              <UiTraceTitle :class="i < stage ? 'text-foreground font-medium' : ''">{{ label }}</UiTraceTitle>
            </UiTraceLine>
          </div>
        </UiTrace>
      </Motion>

      <!-- ERROR: the AI couldn't review the attempt -->
      <Motion v-else-if="r.error" key="error" :initial="{ opacity: 0, y: 20 }" :animate="{ opacity: 1, y: 0 }" :transition="{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }" class="mx-auto max-w-lg pt-12 pb-24 text-center sm:pt-24" role="alert">
        <span class="bg-warning text-warning-foreground mx-auto grid size-20 place-items-center rounded-[1.75rem]"><AlertTriangle class="size-9" /></span>
        <h1 class="font-display mt-8 text-4xl leading-tight font-bold">The review couldn't be written</h1>
        <p class="text-muted-foreground mt-3 text-[17px] leading-relaxed">{{ r.error }}</p>
        <p class="text-muted-foreground mt-1 text-[15px]">Your attempt is unchanged.</p>
        <div class="mt-8 flex flex-wrap items-center justify-center gap-3">
          <UiButton variant="outline" size="lg" @click="backAfterError"><ArrowLeft /> Back to my attempt</UiButton>
          <UiButton size="lg" @click="retry"><RotateCcw /> Try again</UiButton>
        </div>
      </Motion>

      <!-- RESULT: the same sheet as the workspace, read-only, with the feedback written against each step -->
      <Motion v-else key="result" :initial="{ opacity: 0, y: 20 }" :animate="{ opacity: 1, y: 0 }" :transition="{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }">
        <header class="mb-7 space-y-2">
          <p class="text-muted-foreground text-sm font-semibold">{{ task.title }} · Review of attempt {{ r.version }}</p>
          <h1 class="font-display text-[2.3rem] leading-[1.03] font-bold text-balance sm:text-5xl">
            {{ open ? (r.outcome === "repeat" ? "The same step still has a problem" : "One step needs another look") : "No issues found" }}
          </h1>
          <p class="text-muted-foreground max-w-xl text-[17px] leading-relaxed">
            {{ open ? "Feedback on the steps you wrote. It is not a grade." : "No issues found in the steps you submitted. This is not a grade." }}
          </p>
          <p v-if="stale" role="status" class="text-warning-foreground border-warning-foreground/50 flex items-start gap-2 border-l-4 py-1 pl-3 text-[15px] font-medium">
            You changed your attempt after this review. Review again to check the changes.
          </p>
        </header>

        <section aria-label="Your submitted steps">
          <ol>
            <li v-for="(step, i) in content.steps" :id="`review-step-${i}`" :key="step.label" tabindex="-1" class="grid grid-cols-[36px_minmax(0,1fr)] gap-x-4 outline-none">
              <div class="flex flex-col items-center">
                <span
                  class="grid size-9 shrink-0 place-items-center rounded-full text-sm font-bold"
                  :class="open && i === gapStep ? 'bg-warning text-warning-foreground' : open && i > gapStep ? 'bg-foreground/8' : 'bg-forest text-white'"
                >
                  <Flag v-if="open && i === gapStep" class="size-4" />
                  <Check v-else-if="!(open && i > gapStep)" class="size-4" :stroke-width="3" />
                  <template v-else>{{ i + 1 }}</template>
                </span>
                <span v-if="i < content.steps.length - 1" class="mt-2 w-0.5 flex-1 rounded-full" :class="open && i >= gapStep ? 'bg-foreground/12' : 'bg-forest/40'" aria-hidden="true" />
              </div>
              <div class="min-w-0 pb-9">
              <h2 class="font-display mb-2 flex min-h-9 items-center text-xl font-bold">{{ step.label }}</h2>

              <div v-if="r.blocks[i]?.trim()" class="text-[17px] leading-8"><RichText :text="r.blocks[i]!" /></div>
              <p v-else class="text-muted-foreground">Nothing written.</p>

              <!-- Feedback for this step -->
              <p v-if="open && i > gapStep" class="text-muted-foreground mt-3 flex items-start gap-2 text-[15px] leading-snug">
                <CornerDownRight class="mt-0.5 size-4 shrink-0" /> Depends on step {{ gapStep + 1 }}. Fix that one first.
              </p>
              <p v-else-if="!(open && i === gapStep)" class="text-forest mt-3 flex items-start gap-2 text-[15px] leading-snug font-medium">
                <Check class="mt-0.5 size-4 shrink-0" :stroke-width="3" /> <span><RichText :text="supported[i] || content.supported[i]!" /></span>
              </p>

              <!-- The issue: a calm white card. Colour is kept to one small label; the text carries the hierarchy. -->
              <article v-else aria-labelledby="gap-title" class="bg-card border-border shadow-small mt-5 overflow-hidden rounded-[var(--corner-card)] border">
                <div class="space-y-5 p-4 sm:p-7">
                  <div class="space-y-2.5">
                    <p class="bg-warning text-warning-foreground inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold">
                      <Repeat2 v-if="r.outcome === 'repeat'" class="size-3.5" />
                      <Flag v-else class="size-3.5" />
                      {{ r.outcome === "repeat" ? "Same issue as last time" : "Needs another look" }}
                    </p>
                    <h3 id="gap-title" class="font-display text-[1.375rem] leading-snug font-bold text-balance sm:text-2xl"><RichText :text="gap.title" /></h3>
                    <p class="text-muted-foreground max-w-[62ch] text-[16px] leading-relaxed"><RichText :text="gap.detail" /></p>
                    <p v-if="r.outcome === 'repeat'" class="text-muted-foreground max-w-[62ch] text-[15px] leading-relaxed">{{ content.repeatNote }}</p>
                  </div>

                  <div class="bg-guidance text-guidance-foreground flex items-start gap-3 rounded-2xl px-4 py-3.5">
                    <Lightbulb class="mt-0.5 size-[18px] shrink-0" />
                    <div class="space-y-0.5">
                      <p class="text-xs font-semibold tracking-wide uppercase opacity-80">Think about</p>
                      <p class="text-[16px] leading-relaxed font-medium"><RichText :text="gap.prompt" /></p>
                    </div>
                  </div>

                  <UiCollapsible v-if="r.outcome === 'repeat' && earlier" class="text-sm">
                    <UiCollapsibleTrigger class="text-muted-foreground hover:text-foreground font-semibold underline underline-offset-4">Your earlier explanation</UiCollapsibleTrigger>
                    <UiCollapsibleContent><blockquote class="border-border text-muted-foreground mt-2 border-l-2 pl-3 leading-relaxed">{{ earlier.explanation }}</blockquote></UiCollapsibleContent>
                  </UiCollapsible>
                </div>

                <!-- Explain first, then revise -->
                <div class="bg-muted/50 border-border space-y-3 border-t p-4 sm:px-7 sm:py-6">
                  <template v-if="r.explained">
                    <p class="text-forest flex items-center gap-2 text-sm font-semibold"><Check class="size-4" :stroke-width="3" /> Your explanation</p>
                    <p class="text-[16px] leading-relaxed">{{ r.explanation }}</p>
                    <div class="flex items-center gap-3 text-sm">
                      <span v-if="r.confidence" class="text-muted-foreground">How sure: <span class="text-foreground font-semibold">{{ confidenceOptions.find((c) => c.value === r.confidence)?.label }}</span></span>
                      <button class="text-muted-foreground hover:text-foreground font-semibold underline underline-offset-4" @click="editExplanation">Edit</button>
                    </div>
                  </template>
                  <template v-else>
                    <div class="space-y-1">
                      <UiLabel for="explanation" class="font-display text-lg font-bold">Why does this step fail?</UiLabel>
                      <p id="explain-help" class="text-muted-foreground text-sm leading-relaxed">Explain the problem in your own words first. Then you fix the step yourself; the tutor won't write the fix.</p>
                    </div>
                    <SampleInput label="explanation" class="pt-1" @fill="s.explainDraft = content.sampleAnswers.explanation">
                      <UiTextarea id="explanation" v-model="s.explainDraft" class="border-foreground/10 min-h-[110px] text-[16px]" placeholder="Write it in your own words. It isn't marked." aria-describedby="explain-help" />
                    </SampleInput>
                    <div class="flex flex-wrap items-center gap-x-3 gap-y-2 pt-1">
                      <span id="confidence-label" class="text-muted-foreground text-sm font-medium">How sure are you?</span>
                      <div class="flex gap-1.5" role="radiogroup" aria-labelledby="confidence-label">
                        <button
                          v-for="c in confidenceOptions"
                          :key="c.value"
                          type="button"
                          role="radio"
                          :aria-checked="s.explainConfidenceDraft === c.value"
                          class="rounded-full border px-3.5 py-1 text-sm font-semibold transition-colors"
                          :class="s.explainConfidenceDraft === c.value ? 'border-foreground bg-foreground text-background' : 'border-foreground/15 bg-card text-muted-foreground hover:border-foreground/35 hover:text-foreground'"
                          @click="s.explainConfidenceDraft = s.explainConfidenceDraft === c.value ? null : c.value"
                        >
                          {{ c.label }}
                        </button>
                      </div>
                    </div>
                  </template>
                  <div class="pt-1">
                    <button type="button" class="text-muted-foreground hover:text-foreground text-sm underline-offset-4 hover:underline" @click="finishOpen = true">Skip: finish with this issue open</button>
                  </div>
                </div>
              </article>
              </div>
            </li>
          </ol>
        </section>

        <!-- Same bar as the workspace: back on the left, the next step on the right -->
        <div class="bg-background/85 sticky bottom-0 z-20 -mx-5 mt-6 border-t px-5 py-3 backdrop-blur-xl sm:-mx-6 sm:px-6">
          <div class="flex items-center justify-between gap-3">
            <UiButton variant="outline" size="lg" class="max-sm:h-11 max-sm:px-4 max-sm:has-[>svg]:px-4" @click="navigateTo(`/task/${id}/work`)"><ArrowLeft /> Back<span class="max-sm:sr-only">&nbsp;to my attempt</span></UiButton>
            <div v-if="open" class="flex items-center gap-3">
              <p v-if="!canRevise" class="text-muted-foreground hidden text-sm sm:block">Write an explanation above first.</p>
              <!-- One-click skip to reflection, promoted from the text link in the gap card so it isn't buried (peer testing: forced through every step) -->
              <UiButton variant="ghost" size="lg" class="max-sm:h-11 max-sm:px-3" @click="finishOpen = true">Finish with gaps</UiButton>
              <UiButton size="lg" class="max-sm:h-11 max-sm:px-4 max-sm:has-[>svg]:px-4" :disabled="!canRevise" @click="revise">Revise step {{ gapStep + 1 }} <ArrowRight /></UiButton>
            </div>
            <UiButton v-else size="lg" class="max-sm:h-11 max-sm:px-4 max-sm:has-[>svg]:px-4" @click="toReflection">Continue to reflection <ArrowRight /></UiButton>
          </div>
        </div>
      </Motion>
    </AnimatePresence>

    <UiAlertDialog v-model:open="finishOpen">
      <UiAlertDialogContent>
        <UiAlertDialogHeader>
          <UiAlertDialogTitle>Finish with this issue open?</UiAlertDialogTitle>
          <UiAlertDialogDescription>It will be listed in your reflection as still open. You can reopen the exercise later.</UiAlertDialogDescription>
        </UiAlertDialogHeader>
        <UiAlertDialogFooter>
          <UiAlertDialogCancel>Keep working</UiAlertDialogCancel>
          <UiAlertDialogAction @click="toReflection">Continue to reflection</UiAlertDialogAction>
        </UiAlertDialogFooter>
      </UiAlertDialogContent>
    </UiAlertDialog>
  </div>
</template>
