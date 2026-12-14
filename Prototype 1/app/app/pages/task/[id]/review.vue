<script setup lang="ts">
import { AlertTriangle, ArrowLeft, ArrowRight, Check, CornerDownRight, Flag, Lightbulb, Loader2, PencilLine, RotateCcw } from "@lucide/vue";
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
/** Each step's state in this review: the flagged one, the ones after it that wait on it, or fine. */
function status(i: number): "gap" | "waiting" | "ok" {
  if (!open.value) return "ok";
  return i === gapStep.value ? "gap" : i > gapStep.value ? "waiting" : "ok";
}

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
  <div v-if="s && r && content" class="bg-secondary min-h-[calc(100dvh-64px)]">
  <div class="mx-auto w-full max-w-[860px] px-5 pt-6 sm:px-6 sm:pt-10">
    <AnimatePresence mode="wait" :initial="false">
      <!-- ANALYSING -->
      <Motion v-if="analysing" key="wait" :initial="{ opacity: 0, y: 20 }" :animate="{ opacity: 1, y: 0 }" :exit="{ opacity: 0, y: -16 }" :transition="{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }" class="mx-auto max-w-md pt-12 pb-24 sm:pt-24">
        <div class="relative mx-auto grid size-24 place-items-center">
          <span class="bg-brand/20 absolute inset-0 animate-ping rounded-full" />
          <span class="bg-brand-soft text-brand-deep relative grid size-24 place-items-center rounded-full"><PencilLine class="size-9" /></span>
        </div>
        <h1 class="font-display mt-8 text-center text-3xl leading-tight font-bold sm:text-4xl">Reviewing attempt {{ r.version }}</h1>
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
        <span class="bg-warning text-warning-foreground mx-auto grid size-20 place-items-center rounded-full"><AlertTriangle class="size-8" /></span>
        <h1 class="font-display mt-8 text-3xl leading-tight font-bold sm:text-4xl">The review couldn't be written</h1>
        <p class="text-muted-foreground mt-3 text-[17px] leading-relaxed">{{ r.error }}</p>
        <p class="text-muted-foreground mt-1 text-[15px]">Your attempt is unchanged.</p>
        <div class="mt-8 flex flex-wrap items-center justify-center gap-3">
          <UiButton variant="outline" size="lg" @click="backAfterError"><ArrowLeft /> Back to my attempt</UiButton>
          <UiButton size="lg" @click="retry"><RotateCcw /> Try again</UiButton>
        </div>
      </Motion>

      <!-- RESULT: each submitted step as a card, with the feedback written against it -->
      <Motion v-else key="result" :initial="{ opacity: 0, y: 20 }" :animate="{ opacity: 1, y: 0 }" :transition="{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }">
        <header class="mb-8 space-y-3">
          <p class="text-muted-foreground text-sm font-semibold">Review of attempt {{ r.version }} <span aria-hidden="true">·</span> Feedback, not a grade</p>
          <h1 class="font-display text-[2rem] leading-[1.08] font-bold text-balance sm:text-[2.6rem]">
            {{ open ? (r.outcome === "repeat" ? "The same step still has a problem" : "One step needs another look") : "No issues found" }}
          </h1>
          <!-- One chip per step: where things stand at a glance, and a way to jump there -->
          <ol class="flex flex-wrap gap-2 pt-1" aria-label="Steps at a glance">
            <li v-for="(step, i) in content.steps" :key="step.label">
              <a
                :href="`#review-step-${i}`"
                class="inline-flex h-8 items-center gap-1.5 rounded-full pr-3 pl-1.5 text-[13px] font-semibold transition-opacity hover:opacity-80"
                :class="status(i) === 'gap' ? 'bg-warning text-warning-foreground' : status(i) === 'waiting' ? 'bg-card text-muted-foreground border-border border' : 'bg-student text-student-foreground'"
              >
                <span class="grid size-5 place-items-center rounded-full" :class="status(i) === 'gap' ? 'bg-warning-foreground/12' : status(i) === 'waiting' ? 'bg-foreground/8' : 'bg-forest text-white'">
                  <Flag v-if="status(i) === 'gap'" class="size-3" />
                  <Check v-else-if="status(i) === 'ok'" class="size-3" :stroke-width="3" />
                  <span v-else class="text-[11px]">{{ i + 1 }}</span>
                </span>
                {{ step.label }}
              </a>
            </li>
          </ol>
          <p v-if="stale" role="status" class="bg-warning text-warning-foreground flex w-fit items-start gap-2 rounded-xl px-3.5 py-2 text-sm font-medium">
            You changed your attempt since this review. Review again to check it.
          </p>
        </header>

        <section aria-label="Your submitted steps">
          <ol class="space-y-4">
            <li
              v-for="(step, i) in content.steps"
              :id="`review-step-${i}`"
              :key="step.label"
              tabindex="-1"
              class="bg-card scroll-mt-24 overflow-hidden rounded-2xl border outline-none"
              :class="status(i) === 'gap' ? 'border-warning-foreground/25 shadow-medium' : 'border-border shadow-small'"
            >
              <div class="p-5 sm:px-7 sm:py-6" :class="status(i) === 'waiting' ? 'opacity-70' : ''">
                <div class="mb-3 flex items-center gap-3">
                  <span
                    class="grid size-8 shrink-0 place-items-center rounded-full text-sm font-bold"
                    :class="status(i) === 'gap' ? 'bg-warning text-warning-foreground' : status(i) === 'waiting' ? 'bg-foreground/8' : 'bg-forest text-white'"
                  >
                    <Flag v-if="status(i) === 'gap'" class="size-4" />
                    <Check v-else-if="status(i) === 'ok'" class="size-4" :stroke-width="3" />
                    <template v-else>{{ i + 1 }}</template>
                  </span>
                  <h2 class="font-display min-w-0 flex-1 text-lg font-bold sm:text-xl">{{ step.label }}</h2>
                  <span
                    class="hidden shrink-0 text-[13px] font-semibold sm:inline"
                    :class="status(i) === 'gap' ? 'text-warning-foreground' : status(i) === 'waiting' ? 'text-muted-foreground' : 'text-forest'"
                  >
                    {{ status(i) === "gap" ? "Needs another look" : status(i) === "waiting" ? `Waits on step ${gapStep + 1}` : "Looks right" }}
                  </span>
                </div>

                <!-- What was submitted -->
                <div v-if="r.blocks[i]?.trim()" class="text-[17px] leading-8 sm:pl-11"><RichText :text="r.blocks[i]!" /></div>
                <p v-else class="text-muted-foreground italic sm:pl-11">Nothing written.</p>

                <!-- Feedback for this step -->
                <p v-if="status(i) === 'waiting'" class="text-muted-foreground mt-3 flex items-start gap-2 text-[15px] leading-snug sm:pl-11">
                  <CornerDownRight class="mt-0.5 size-4 shrink-0" /> Depends on step {{ gapStep + 1 }}. Fix that one first.
                </p>
                <p v-else-if="status(i) === 'ok'" class="bg-student text-student-foreground mt-4 flex items-start gap-2 rounded-xl px-3.5 py-2.5 text-[15px] leading-snug font-medium sm:ml-11">
                  <Check class="mt-0.5 size-4 shrink-0" :stroke-width="3" /> <span><RichText :text="supported[i] || content.supported[i]!" /></span>
                </p>
              </div>

              <!-- The issue, inside the step's own card -->
              <article v-if="status(i) === 'gap'" aria-labelledby="gap-title" class="border-border border-t">
                <div class="space-y-5 p-5 sm:px-7 sm:py-6">
                  <div class="space-y-2">
                    <h3 id="gap-title" class="font-display text-[1.3rem] leading-snug font-bold text-balance sm:text-[1.5rem]"><RichText :text="gap.title" /></h3>
                    <p class="text-muted-foreground max-w-[62ch] text-[16px] leading-relaxed"><RichText :text="gap.detail" /></p>
                    <p v-if="r.outcome === 'repeat'" class="text-muted-foreground max-w-[62ch] text-[15px] leading-relaxed">{{ content.repeatNote }}</p>
                  </div>

                  <div class="bg-guidance text-guidance-foreground flex items-start gap-3 rounded-xl px-4 py-3.5">
                    <Lightbulb class="mt-0.5 size-[18px] shrink-0" />
                    <div class="space-y-0.5">
                      <p class="text-sm font-semibold opacity-80">Think about</p>
                      <p class="text-[16px] leading-relaxed font-medium"><RichText :text="gap.prompt" /></p>
                    </div>
                  </div>

                  <UiCollapsible v-if="r.outcome === 'repeat' && earlier" class="text-sm">
                    <UiCollapsibleTrigger class="text-muted-foreground hover:text-foreground font-semibold underline underline-offset-4">Your earlier explanation</UiCollapsibleTrigger>
                    <UiCollapsibleContent><blockquote class="border-border text-muted-foreground mt-2 border-l-2 pl-3 leading-relaxed">{{ earlier.explanation }}</blockquote></UiCollapsibleContent>
                  </UiCollapsible>
                </div>

                <!-- Explain first, then revise -->
                <div class="bg-muted border-border space-y-3 border-t p-5 sm:px-7 sm:py-6">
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
                      <p id="explain-help" class="text-muted-foreground text-sm leading-relaxed">In your own words. Then you'll fix the step yourself.</p>
                    </div>
                    <UiTextarea id="explanation" v-model="s.explainDraft" class="bg-card min-h-[110px] text-[16px]" placeholder="This isn't marked." aria-describedby="explain-help" />
                    <div class="flex flex-wrap items-center gap-x-3 gap-y-2 pt-1">
                      <span id="confidence-label" class="text-muted-foreground text-sm font-medium">How sure are you?</span>
                      <div class="flex gap-1.5" role="radiogroup" aria-labelledby="confidence-label">
                        <button
                          v-for="c in confidenceOptions"
                          :key="c.value"
                          type="button"
                          role="radio"
                          :aria-checked="s.explainConfidenceDraft === c.value"
                          class="h-8 rounded-full border px-3.5 text-sm font-semibold transition-colors"
                          :class="s.explainConfidenceDraft === c.value ? 'border-foreground bg-foreground text-background' : 'border-foreground/15 bg-card text-muted-foreground hover:border-foreground/35 hover:text-foreground'"
                          @click="s.explainConfidenceDraft = s.explainConfidenceDraft === c.value ? null : c.value"
                        >
                          {{ c.label }}
                        </button>
                      </div>
                    </div>
                  </template>
                </div>
              </article>
            </li>
          </ol>
        </section>

        <!-- Same bar as the workspace: back on the left, the next step on the right -->
        <div class="before:bg-background/90 before:border-border sticky bottom-0 z-20 mt-8 py-3 before:absolute before:inset-y-0 before:left-1/2 before:-z-10 before:w-screen before:-translate-x-1/2 before:border-t before:backdrop-blur-xl">
          <div class="flex items-center justify-between gap-3">
            <UiButton variant="outline" size="lg" class="max-sm:size-11 max-sm:px-0 max-sm:has-[>svg]:px-0" aria-label="Back to my attempt" @click="navigateTo(`/task/${id}/work`)"><ArrowLeft /> <span class="max-sm:hidden">Back</span></UiButton>
            <div v-if="open" class="flex items-center gap-1.5 sm:gap-3">
              <p v-if="!canRevise" class="text-muted-foreground hidden text-sm lg:block">Explain the issue first</p>
              <!-- One-click skip to reflection, promoted from the text link in the gap card so it isn't buried (peer testing: forced through every step) -->
              <UiButton variant="ghost" size="lg" class="text-muted-foreground hover:text-foreground max-sm:h-11 max-sm:px-3" @click="finishOpen = true">Finish anyway</UiButton>
              <UiButton size="lg" class="max-sm:h-11 max-sm:px-4 max-sm:has-[>svg]:px-4" :disabled="!canRevise" @click="revise">Revise step {{ gapStep + 1 }} <ArrowRight /></UiButton>
            </div>
            <UiButton v-else size="lg" class="max-sm:h-11 max-sm:px-4 max-sm:has-[>svg]:px-4" @click="toReflection">Continue to reflection <ArrowRight /></UiButton>
          </div>
        </div>
      </Motion>
    </AnimatePresence>

  </div>

    <UiAlertDialog v-model:open="finishOpen">
      <UiAlertDialogContent>
        <UiAlertDialogHeader>
          <UiAlertDialogTitle>Finish with this issue open?</UiAlertDialogTitle>
          <UiAlertDialogDescription>It will show as open in your reflection.</UiAlertDialogDescription>
        </UiAlertDialogHeader>
        <UiAlertDialogFooter>
          <UiAlertDialogCancel>Keep working</UiAlertDialogCancel>
          <UiAlertDialogAction @click="toReflection">Continue to reflection</UiAlertDialogAction>
        </UiAlertDialogFooter>
      </UiAlertDialogContent>
    </UiAlertDialog>
  </div>
</template>
