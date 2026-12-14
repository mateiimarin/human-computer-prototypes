<script setup lang="ts">
import { useMediaQuery } from "@vueuse/core";
import { ArrowDown } from "@lucide/vue";
import { animate } from "motion-v";
import { hasWork, latestReview, submitReview } from "~/domain/session";

definePageMeta({ layout: "session" });
const app = useApp();
const id = useTaskId();
const s = useSession();
const content = useTaskContent();
const task = computed(() => app.task(id.value)!);
useHead({ title: computed(() => `Work · ${task.value.title}`) });

const wide = useMediaQuery("(min-width: 1024px)");
const { open: helpOpen, tab: sidebarTab } = useTutorPanel();
const ai = useAi();
const error = ref("");
const editor = ref<{ focusStep: (i: number) => void }>();
const sheetOpen = computed({
  get: () => helpOpen.value && !wide.value,
  set: (v) => (helpOpen.value = v),
});
const inlineRail = computed(() => helpOpen.value && wide.value);

/*
 * Focus flow (tablet and desktop): the column snaps between two full views. First the exercise, large, with the
 * attempt peeking at the bottom; then the attempt, which fills the view and scrolls inside its own sheet.
 * Whichever view is in focus is full size; the other shrinks and fades a little, following the scroll.
 */
const snap = useMediaQuery("(min-width: 768px) and (min-height: 560px)");
const column = ref<HTMLElement>();
const attemptSection = ref<HTMLElement>();
const exerciseSection = ref<HTMLElement>();
const progress = ref(0);
function onScroll() {
  const c = column.value;
  const top = attemptSection.value?.offsetTop ?? 0;
  if (c && top > 0) progress.value = Math.min(1, Math.max(0, c.scrollTop / top));
}
const exerciseStyle = computed(() =>
  snap.value ? { transform: `scale(${1 - 0.035 * progress.value})`, opacity: 1 - 0.5 * progress.value } : {},
);
const attemptStyle = computed(() =>
  snap.value ? { transform: `scale(${0.94 + 0.06 * progress.value})`, opacity: 0.55 + 0.45 * progress.value } : {},
);
const atAttempt = computed(() => !snap.value || progress.value > 0.98);
const reduceMotion = useMediaQuery("(prefers-reduced-motion: reduce)");

/** Glides the column to `top` on a spring. Snapping is paused meanwhile, so the browser doesn't cut the glide short. */
let glide: { stop: () => void } | null = null;
let gliding = 0;
function glideTo(top: number, smooth = true) {
  const c = column.value;
  if (!c) return;
  glide?.stop();
  if (!smooth || reduceMotion.value) {
    c.scrollTop = top;
    onScroll();
    return;
  }
  c.style.scrollSnapType = "none";
  gliding = Date.now() + 2000;
  glide = animate(c.scrollTop, top, {
    type: "spring",
    stiffness: 340,
    damping: 38,
    restDelta: 0.5,
    onUpdate: (v: number) => (c.scrollTop = v),
    onComplete: () => {
      c.style.scrollSnapType = "";
      gliding = Date.now() + 120;
    },
  });
}
function toAttempt(smooth = true) {
  if (!snap.value || !attemptSection.value) return;
  glideTo(attemptSection.value.offsetTop, smooth);
}
function toExercise() {
  const c = column.value;
  const ex = exerciseSection.value;
  if (!c || !ex) return;
  // A long exercise ends at its bottom; a short one is shown from the top
  glideTo(Math.max(0, ex.offsetTop + ex.offsetHeight - c.clientHeight));
}

/*
 * Mouse wheels and trackpads: one scroll in a direction glides to the other view, rather than leaving the
 * browser's snapping to decide (it tends to fall back to where it started). Scrolling inside the sheet, or
 * through a long exercise, works as usual until its edge.
 */
function onWheel(e: WheelEvent) {
  const c = column.value;
  const ex = exerciseSection.value;
  if (!snap.value || !c || !ex || Math.abs(e.deltaY) < Math.abs(e.deltaX)) return;
  if (Date.now() < gliding) return e.preventDefault();
  const glide = (to: () => void) => {
    e.preventDefault();
    to();
  };
  if (e.deltaY > 0 && !atAttempt.value) {
    const moreExercise = c.scrollTop + c.clientHeight < ex.offsetTop + ex.offsetHeight - 2;
    if (!moreExercise) glide(toAttempt);
  } else if (e.deltaY < 0 && progress.value > 0.02) {
    const inner = (e.target as HTMLElement).closest<HTMLElement>("[data-sheet-scroll]");
    if (atAttempt.value && inner && inner.scrollTop > 0) return;
    glide(toExercise);
  }
}
watch(
  () => s.value?.blocks,
  () => (error.value = ""),
  { deep: true },
);

onMounted(() => {
  // On desktop widths the 3-tab sidebar docks beside the solution sheet. On narrow screens it opens as a sheet.
  helpOpen.value = wide.value || !!s.value.openTutor;
  if (s.value.openTutor) sidebarTab.value = "tutor";
  s.value.openTutor = false;
  // Coming back to work already started: open on the attempt rather than the exercise
  if (hasWork(s.value) || s.value.reviews.length || s.value.focusStep !== null) nextTick(() => toAttempt(false));
  if (s.value.focusStep !== null) {
    const i = s.value.focusStep;
    s.value.focusStep = null;
    nextTick(() => editor.value?.focusStep(i));
  }
});
// The header's "Review" button runs this page's review while it is mounted
const { reviewHandler } = useWorkActions();
onMounted(() => (reviewHandler.value = review));
onBeforeUnmount(() => {
  if (reviewHandler.value === review) reviewHandler.value = null;
});
function focusStep(i: number) {
  if (!wide.value) helpOpen.value = false;
  nextTick(() => editor.value?.focusStep(i));
}
function review() {
  error.value = "";
  const r = submitReview(s.value);
  if (r === "ok") {
    // The AI reviews the attempt while the review screen shows its progress
    ai.reviewAttempt(s.value, content.value, latestReview(s.value)!.version);
    s.value.phase = "review";
    return navigateTo(`/task/${id.value}/review`);
  }
  if (r === "empty") {
    error.value = "Write at least one step before you review.";
    focusStep(0);
  } else error.value = "Nothing has changed since the last review. Change a step first.";
}
</script>

<template>
  <div v-if="s && content" class="flex" :class="snap ? 'h-[calc(100dvh-64px)]' : 'min-h-[calc(100dvh-64px)]'">
    <!-- The work column: exercise, then attempt -->
    <div
      ref="column"
      class="bg-secondary relative min-w-0 flex-1"
      :class="snap ? 'snap-y snap-mandatory overflow-y-auto overscroll-contain' : ''"
      @scroll.passive="onScroll"
      @wheel="onWheel"
    >
      <!-- Exercise view: large and centred, with the attempt peeking underneath -->
      <section
        ref="exerciseSection"
        aria-label="Exercise"
        class="flex flex-col items-center px-5 pt-6 sm:px-8"
        :class="snap ? 'min-h-[calc(100%-112px)] snap-start justify-center pb-8 will-change-transform' : 'pb-2'"
        :style="exerciseStyle"
      >
        <div class="bg-card border-border shadow-small w-full max-w-[960px] rounded-3xl border p-6 sm:p-10">
          <p class="mb-5 flex items-baseline gap-2">
            <span class="text-sm font-semibold">Exercise</span>
            <span class="text-muted-foreground text-sm">{{ task.topic }}</span>
          </p>
          <TaskContext :content="content" hide-label :large="snap" />
        </div>
        <button
          v-if="snap"
          type="button"
          class="text-muted-foreground hover:text-foreground mt-5 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold transition-colors"
          :class="atAttempt ? 'pointer-events-none opacity-0' : ''"
          @click="toAttempt()"
        >
          Start writing <ArrowDown class="size-4" />
        </button>
      </section>

      <!-- Attempt view: fills the screen and stays put; the sheet scrolls inside itself -->
      <section
        ref="attemptSection"
        aria-label="Your attempt"
        class="flex flex-col px-5 pt-6 pb-6 sm:px-8"
        :class="snap ? 'h-full snap-start origin-top will-change-transform' : 'pb-12'"
        :style="attemptStyle"
        @focusin="!atAttempt && toAttempt()"
        @click="!atAttempt && toAttempt()"
      >
        <div class="mx-auto flex min-h-0 w-full max-w-[960px] flex-1 flex-col">
          <AttemptEditor ref="editor" :content="content" :error="error" :fill="snap" @to-exercise="toExercise" />
        </div>
      </section>
    </div>

    <!-- Docked sidebar (wide screens): slides in and out from the right edge -->
    <AnimatePresence :initial="false">
      <Motion
        v-if="inlineRail"
        key="rail"
        :initial="{ width: 0 }"
        :animate="{ width: 400 }"
        :exit="{ width: 0 }"
        :transition="{ type: 'spring', stiffness: 360, damping: 40 }"
        class="bg-card border-border text-foreground sticky top-[64px] h-[calc(100dvh-64px)] flex-none overflow-hidden border-l"
        as="aside"
        aria-label="Workspace sidebar"
      >
        <div class="h-full w-[400px]">
          <TutorRail :content="content" @focus-step="focusStep" />
        </div>
      </Motion>
    </AnimatePresence>

    <!-- Sidebar sheet (narrow screens) -->
    <UiSheet v-model:open="sheetOpen">
      <UiSheetContent side="right" class="bg-card text-foreground w-full gap-0 border-0 p-0 sm:max-w-[440px]">
        <UiSheetHeader class="sr-only"><UiSheetTitle>Workspace sidebar</UiSheetTitle><UiSheetDescription>Tutor chat, timeline, and personal notes.</UiSheetDescription></UiSheetHeader>
        <TutorRail v-if="sheetOpen" :content="content" sheet @focus-step="focusStep" />
      </UiSheetContent>
    </UiSheet>
  </div>
</template>
