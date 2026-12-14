<script setup lang="ts">
import { ArrowUp, Flag } from "@lucide/vue";
import type { TaskContent } from "~/data/types";
import { currentGap, hasOpenGap, isStale, latestReview } from "~/domain/session";

const props = defineProps<{ content: TaskContent; error?: string; fill?: boolean }>();
defineEmits<{ toExercise: [] }>();
const s = useSession();
const id = useTaskId();
const sheet = ref<{ focusStep: (i: number) => void; setStepText: (i: number, text: string) => void }>();

const review = computed(() => latestReview(s.value));
const stale = computed(() => isStale(s.value));
const open = computed(() => hasOpenGap(s.value));
const gap = computed(() => currentGap(s.value, props.content));
const gapStep = computed(() => (open.value ? gap.value.step : null));
const attempt = computed(() => (review.value?.version ?? 0) + (stale.value || !review.value ? 1 : 0));

/** One line under the title, only once there has been a review: where it left things. */
const status = computed(() => {
  const v = review.value?.version;
  if (!v) return null;
  if (open.value)
    return {
      gap: true,
      text: stale.value
        ? `Revising after review ${v}. Review again when ready.`
        : `Review ${v} flagged step ${gap.value.step + 1}. Fix it, then review again.`,
    };
  return { gap: false, text: stale.value ? `Changed since review ${v}. Review again to check.` : `Review ${v} found no issues.` };
});

function focusStep(i: number) {
  sheet.value?.focusStep(i);
}
defineExpose({ focusStep });
</script>

<template>
  <section aria-labelledby="attempt-title" class="space-y-4" :class="fill ? 'flex min-h-0 flex-1 flex-col' : ''">
    <header class="flex items-center justify-between gap-4">
      <div class="flex min-w-0 items-center gap-2.5">
        <h1 id="attempt-title" class="font-display text-xl leading-tight font-bold sm:text-[1.375rem]">Your attempt</h1>
        <span v-if="attempt > 1" class="bg-card border-border text-muted-foreground rounded-full border px-2.5 py-0.5 text-xs font-semibold">Attempt {{ attempt }}</span>
        <UiButton v-if="fill" variant="ghost" size="xs" class="text-muted-foreground hover:text-foreground" @click="$emit('toExercise')"><ArrowUp /> Exercise</UiButton>
      </div>

      <!-- Independent of the set-up choice, so step hints can be toggled cleanly at any time -->
      <label class="text-muted-foreground hover:text-foreground flex shrink-0 cursor-pointer items-center gap-2 text-sm font-medium transition-colors">
        <UiSwitch v-model="s.scaffoldVisible" aria-label="Show step hints" />
        Step hints
      </label>
    </header>

    <p
      v-if="status"
      class="-mt-1 flex items-start gap-2 text-sm leading-snug"
      :class="status.gap ? 'text-warning-foreground font-medium' : 'text-muted-foreground'"
      role="status"
    >
      <Flag v-if="status.gap" class="mt-0.5 size-4 shrink-0" />
      <span>
        {{ status.text }}
        <NuxtLink v-if="status.gap" :to="`/task/${id}/review`" class="ml-1 font-semibold underline underline-offset-4">See the feedback</NuxtLink>
      </span>
    </p>

    <Transition enter-active-class="transition duration-300" enter-from-class="-translate-y-2 opacity-0">
      <p v-if="error" role="alert" class="bg-warning text-warning-foreground rounded-xl px-4 py-3 text-sm font-medium">{{ error }}</p>
    </Transition>

    <!-- Single unified Notion-style solution sheet -->
    <SolutionSheet
      ref="sheet"
      :fill="fill"
      :content="content"
      :gap-step="gapStep"
      :gap-title="gap.title"
      :gap-explanation="open && review?.explained ? review.explanation : null"
    />
  </section>
</template>
