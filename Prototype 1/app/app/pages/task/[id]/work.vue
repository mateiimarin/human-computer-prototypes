<script setup lang="ts">
import { useMediaQuery } from "@vueuse/core";
import { ArrowRight, ChevronDown, PanelRight } from "@lucide/vue";
import { latestReview, submitReview } from "~/domain/session";

const contextOpen = ref(true);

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
  if (s.value.focusStep !== null) {
    const i = s.value.focusStep;
    s.value.focusStep = null;
    nextTick(() => editor.value?.focusStep(i));
  }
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
  <div v-if="s && content" class="grid min-h-[calc(100dvh-64px)] items-start" :class="inlineRail ? 'lg:grid-cols-[minmax(0,1fr)_400px]' : ''">
    <!-- Main workspace: non-sticky exercise prompt above a full-height solution sheet -->
    <div class="flex min-h-[calc(100dvh-64px)] min-w-0 flex-col">
      <div class="mx-auto w-full max-w-[820px] flex-1 px-5 pt-6 pb-12 sm:px-8">
        <!-- Calm, collapsible exercise prompt that scrolls naturally out of the way while writing -->
        <UiCollapsible v-model:open="contextOpen" as="section" aria-label="Exercise" class="bg-card/80 border-border/80 rounded-2xl border shadow-xs">
          <UiCollapsibleTrigger class="group flex w-full items-center justify-between gap-3 px-5 py-3.5 text-left sm:px-6">
            <span class="flex min-w-0 items-center gap-2.5">
              <span class="text-muted-foreground shrink-0 text-[11px] font-bold tracking-wider uppercase">Exercise</span>
              <span class="text-muted-foreground/50 shrink-0 text-xs" aria-hidden="true">·</span>
              <span class="text-foreground/85 truncate text-sm font-semibold">{{ task.topic }}</span>
            </span>
            <span class="text-muted-foreground inline-flex shrink-0 items-center gap-1 text-xs font-medium">
              <span class="hidden sm:inline">{{ contextOpen ? "Hide" : "Show" }}</span>
              <ChevronDown class="size-4 transition-transform group-data-[state=open]:rotate-180" />
            </span>
          </UiCollapsibleTrigger>
          <UiCollapsibleContent class="border-border/60 border-t px-5 py-4 sm:px-6 sm:py-5">
            <TaskContext :content="content" hide-label />
          </UiCollapsibleContent>
        </UiCollapsible>

        <Reveal :y="16" class="pt-7">
          <AttemptEditor ref="editor" :content="content" :error="error" />
        </Reveal>
      </div>

      <!-- Bottom action bar: secondary on the left, review CTA on the right -->
      <div class="bg-background/92 border-border/75 sticky bottom-0 z-20 border-t backdrop-blur-xl">
        <div class="mx-auto flex w-full max-w-[820px] items-center justify-between gap-3 px-5 py-2.5 sm:px-8">
          <UiButton variant="outline" size="lg" class="max-sm:h-10 max-sm:px-3.5 max-sm:has-[>svg]:px-3.5 max-sm:gap-1.5" :aria-expanded="helpOpen" @click="helpOpen = !helpOpen">
            <PanelRight class="size-4" /> {{ helpOpen ? "Hide sidebar" : "Open sidebar" }}
          </UiButton>
          <UiButton size="lg" class="max-sm:h-10 max-sm:px-3.5 max-sm:has-[>svg]:px-3.5 max-sm:gap-1.5" @click="review">Review my attempt <ArrowRight /></UiButton>
        </div>
      </div>
    </div>

    <!-- Docked 3-tab sidebar (wide screens), flush with the session header -->
    <AnimatePresence>
      <Motion
        v-if="inlineRail"
        key="rail"
        :initial="{ opacity: 0, x: 32 }"
        :animate="{ opacity: 1, x: 0 }"
        :exit="{ opacity: 0, x: 32 }"
        :transition="{ type: 'spring', stiffness: 340, damping: 34 }"
        class="bg-card border-border/75 text-foreground sticky top-[64px] h-[calc(100dvh-64px)] overflow-hidden border-l"
        as="aside"
        aria-label="Workspace sidebar"
      >
        <TutorRail :content="content" @focus-step="focusStep" />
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
