<script setup lang="ts">
import { ArrowRight, EllipsisVertical, Lightbulb, PanelRightOpen, RotateCcw, SlidersHorizontal, X } from "@lucide/vue";
import { toast } from "vue-sonner";
import { phases } from "~/lib/journey";
import { hintsLabel, remainingHints, shareByYou } from "~/domain/session";

const app = useApp();
const route = useRoute();
const id = useTaskId();
const task = computed(() => app.task(id.value));
const s = useSession();
const content = useTaskContent();
const assist = useAssistDialog();
const { open: sidebarOpen } = useTutorPanel();
const { reviewHandler } = useWorkActions();
const restartOpen = ref(false);
const detailsOpen = ref(false);

const current = computed(() => Math.max(0, phases.findIndex((p) => route.path.endsWith(`/${p.id}`))));
const reach = computed(() => {
  if (!s.value?.started) return 0;
  return s.value.reviews.length ? 3 : 1 + (route.path.endsWith("/review") ? 1 : 0);
});
function href(i: number) {
  return `/task/${id.value}/${phases[i]!.id}`;
}
const onWork = computed(() => !!s.value?.started && current.value === 1);
// Hints only matter while working; review and reflection don't offer help to change
const showHints = onWork;
const hintsLeft = computed(() => (s.value ? remainingHints(s.value) : 0));
/** Long form, for the details and for screen readers. */
const hintsText = computed(() =>
  !s.value ? "" : s.value.budget === 0 ? hintsLabel(0) : `${hintsLeft.value} of ${hintsLabel(s.value.budget)} left`,
);
// "% done by you": shown once there is something to count, on every screen but the reflection, which has the full picture.
const share = computed(() => (s.value?.started && content.value && current.value !== 3 ? shareByYou(s.value, content.value) : null));
const showChip = computed(() => share.value !== null || showHints.value);
const chipLabel = computed(() =>
  [share.value !== null ? `${share.value}% done by you` : "", showHints.value ? hintsText.value : "", "Show details"].filter(Boolean).join(". "),
);
// Progress ring in the chip
const RING = 2 * Math.PI * 6;

function changeHints() {
  detailsOpen.value = false;
  assist.open.value = true;
}
function startOver() {
  app.startOver(id.value);
  restartOpen.value = false;
  toast.success("Exercise reset");
  navigateTo(`/task/${id.value}`);
}
</script>

<template>
  <div class="flex min-h-dvh flex-col">
    <header class="bg-background/90 border-border sticky top-0 z-30 border-b backdrop-blur-xl">
      <div class="relative mx-auto flex h-[64px] w-full max-w-[1600px] items-center gap-2 px-3 sm:gap-3 sm:px-6">
        <!-- Left: leave + title -->
        <div class="flex min-w-0 flex-1 items-center gap-2">
          <UiTooltip>
            <UiTooltipTrigger as-child>
              <UiButton variant="ghost" size="icon" class="size-9 shrink-0" aria-label="Leave this exercise. Your work is kept." @click="navigateTo('/')"><X class="size-4" /></UiButton>
            </UiTooltipTrigger>
            <UiTooltipContent>Leave. Your work is kept.</UiTooltipContent>
          </UiTooltip>
          <p class="hidden min-w-0 truncate text-[15px] leading-tight font-semibold xl:block">{{ task?.title }}</p>
          <span class="text-muted-foreground truncate text-sm font-semibold max-sm:hidden md:hidden">{{ phases[current]!.label }}<span class="max-sm:hidden"> · {{ current + 1 }} of {{ phases.length }}</span></span>
        </div>

        <!-- Center: the four phases, centered on the screen rather than in the space left over -->
        <nav aria-label="Session progress" class="absolute top-1/2 left-1/2 hidden -translate-x-1/2 -translate-y-1/2 md:block">
          <ol class="bg-foreground/6 flex items-center gap-1 rounded-full p-1">
            <li v-for="(p, i) in phases" :key="p.id">
              <component
                :is="i <= reach && i !== current ? 'NuxtLink' : 'span'"
                :to="i <= reach && i !== current ? href(i) : undefined"
                :aria-current="i === current ? 'step' : undefined"
                :class="['relative flex h-9 items-center gap-2 rounded-full px-3 text-sm font-semibold whitespace-nowrap sm:px-3.5', i === current ? 'text-foreground' : i <= reach ? 'text-foreground/75 hover:text-foreground' : 'text-muted-foreground/80']"
              >
                <Motion v-if="i === current" layout-id="step-pill" class="bg-card absolute inset-0 rounded-full shadow-xs" :transition="{ type: 'spring', stiffness: 420, damping: 34 }" />
                <span :class="['relative grid size-5 place-items-center rounded-full text-[11px] font-bold', i < current ? 'bg-forest text-white' : i === current ? 'bg-brand text-foreground' : 'bg-foreground/8']">
                  <svg v-if="i < current" viewBox="0 0 12 12" class="size-3" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m2.5 6.2 2.2 2.2 4.8-5" /></svg>
                  <template v-else>{{ i + 1 }}</template>
                </span>
                <span class="relative">{{ p.label }}</span>
              </component>
            </li>
          </ol>
        </nav>

        <!-- Right: one compact status chip, the sidebar (when hidden), the menu, and the main action in the corner -->
        <div class="flex flex-1 items-center justify-end gap-1.5 sm:gap-2">
          <Transition enter-active-class="transition duration-500 ease-out" enter-from-class="translate-y-1 opacity-0">
            <div v-if="showChip" class="flex">
            <UiPopover v-model:open="detailsOpen">
              <UiPopoverTrigger as-child>
                <button
                  type="button"
                  data-testid="progress-chip"
                  class="border-border hover:bg-muted data-[state=open]:bg-muted flex h-9 shrink-0 items-center gap-2 rounded-full border px-3 text-[13px] font-semibold tabular-nums transition-colors"
                  :aria-label="chipLabel"
                >
                  <template v-if="share !== null">
                    <svg viewBox="0 0 16 16" class="size-4 -rotate-90" aria-hidden="true">
                      <circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="2.5" class="text-foreground/10" />
                      <circle cx="8" cy="8" r="6" fill="none" stroke="var(--forest)" stroke-width="2.5" stroke-linecap="round" :stroke-dasharray="RING" :stroke-dashoffset="RING * (1 - share / 100)" class="transition-[stroke-dashoffset] duration-700" />
                    </svg>
                    <span>{{ share }}%</span>
                  </template>
                  <span v-if="share !== null && showHints" class="bg-border h-4 w-px" aria-hidden="true" />
                  <span v-if="showHints" class="flex items-center gap-1" :class="hintsLeft === 0 ? 'text-muted-foreground' : ''">
                    <Lightbulb class="text-brand-deep size-3.5" />
                    <template v-if="s.budget === 0">Off</template>
                    <span v-else>{{ hintsLeft }}<span class="text-muted-foreground font-medium">/{{ s.budget }}</span></span>
                  </span>
                </button>
              </UiPopoverTrigger>
              <UiPopoverContent align="end" :side-offset="8" class="w-80 rounded-2xl p-0 shadow-medium">
                <div v-if="share !== null" class="space-y-2 p-4">
                  <div class="flex items-baseline justify-between gap-3">
                    <p class="text-sm font-semibold">Done by you</p>
                    <p class="text-forest text-sm font-bold tabular-nums">{{ share }}%</p>
                  </div>
                  <div class="bg-foreground/8 h-1.5 overflow-hidden rounded-full" aria-hidden="true">
                    <div class="bg-forest h-full rounded-full transition-[width] duration-700" :style="{ width: `${share}%` }" />
                  </div>
                  <p class="text-muted-foreground text-[13px] leading-relaxed">How much of this exercise you wrote yourself, counting hints and tutor questions. Not a measure of understanding.</p>
                </div>
                <div v-if="showHints" class="space-y-2 p-4" :class="share !== null ? 'border-border border-t' : ''">
                  <div class="flex items-baseline justify-between gap-3">
                    <p class="text-sm font-semibold">Hints</p>
                    <p class="text-sm font-bold tabular-nums">{{ hintsText }}</p>
                  </div>
                  <p class="text-muted-foreground text-[13px] leading-relaxed">
                    {{ s.budget === 0 ? "You chose to work without hints. The tutor still answers questions, never with the full answer." : "Ask the tutor for one with the Hint button. Each hint is unlocked by a short question." }}
                  </p>
                  <UiButton variant="outline" size="sm" class="mt-1 w-full" @click="changeHints"><SlidersHorizontal /> Change hints</UiButton>
                </div>
              </UiPopoverContent>
            </UiPopover>
            </div>
          </Transition>

          <UiTooltip v-if="onWork && !sidebarOpen">
            <UiTooltipTrigger as-child>
              <UiButton variant="ghost" size="icon-sm" class="shrink-0" aria-label="Open sidebar" @click="sidebarOpen = true"><PanelRightOpen /></UiButton>
            </UiTooltipTrigger>
            <UiTooltipContent>Tutor, timeline and notes</UiTooltipContent>
          </UiTooltip>

          <UiDropdownMenu>
            <UiDropdownMenuTrigger as-child>
              <UiButton variant="ghost" size="icon-sm" class="shrink-0" aria-label="Session menu"><EllipsisVertical /></UiButton>
            </UiDropdownMenuTrigger>
            <UiDropdownMenuContent align="end" class="w-56 rounded-2xl p-1.5">
              <UiDropdownMenuItem variant="destructive" class="rounded-xl py-2.5" @select="restartOpen = true"><RotateCcw /> Start over</UiDropdownMenuItem>
            </UiDropdownMenuContent>
          </UiDropdownMenu>

          <UiButton v-if="onWork" size="sm" class="shrink-0 max-sm:px-3.5" aria-label="Review my attempt" @click="reviewHandler?.()">Review <ArrowRight class="max-sm:hidden" /></UiButton>
        </div>
      </div>
    </header>

    <main id="main" tabindex="-1" class="flex-1 outline-none"><slot /></main>

    <AssistanceDialog v-if="s" />

    <UiAlertDialog v-model:open="restartOpen">
      <UiAlertDialogContent>
        <UiAlertDialogHeader>
          <UiAlertDialogTitle>Start this exercise over?</UiAlertDialogTitle>
          <UiAlertDialogDescription>This removes your attempt, hints, tutor conversation and reviews for this exercise.</UiAlertDialogDescription>
        </UiAlertDialogHeader>
        <UiAlertDialogFooter>
          <UiAlertDialogCancel>Stay</UiAlertDialogCancel>
          <UiAlertDialogAction class="bg-destructive hover:bg-destructive/90 text-white" @click="startOver">Start over</UiAlertDialogAction>
        </UiAlertDialogFooter>
      </UiAlertDialogContent>
    </UiAlertDialog>
  </div>
</template>
