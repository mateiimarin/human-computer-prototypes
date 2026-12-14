<script setup lang="ts">
import { ArrowRight, Flag, RotateCcw } from "@lucide/vue";
import type { Contribution } from "~/data/types";
import { displayOrigin, originLabels, relabel, relabelChoices, type DisplayOrigin } from "~/domain/session";

const props = defineProps<{
  contributions: Contribution[];
  gaps: string[];
  /** Corrections the student made to a label: contribution id → choice. */
  flags: Record<string, string>;
  attempts: number;
  hintsUsed: number;
}>();
const emit = defineEmits<{ show: [step: number]; showTutor: []; reopen: [] }>();

const origin = (c: Contribution) => displayOrigin(c, props.flags);
const count = (o: DisplayOrigin) => props.contributions.filter((c) => origin(c) === o).length;
const stats = computed(() =>
  [
    // "Revised" entries are still the student's own writing, so they count in the same tile; their
    // per-entry tag below still discloses that tutor feedback was involved (fixes the "You wrote"
    // over-credit the heuristic evaluation flagged).
    { key: "you", label: originLabels.you, hint: "Steps and explanations", value: count("you") + count("revised"), dot: "bg-forest" },
    { key: "prompted", label: originLabels.prompted, hint: "Questions to you", value: count("prompted"), dot: "bg-iris" },
    { key: "supplied", label: originLabels.supplied, hint: "Hints unlocked", value: count("supplied"), dot: "bg-coral" },
    { key: "mixed", label: "Mixed or not sure", hint: "Relabelled by you", value: count("mixed") + count("unclear"), dot: "bg-sun-deep" },
  ].filter((x) => x.key !== "mixed" || x.value > 0),
);
const dotClass = (o: DisplayOrigin) =>
  o === "you" ? "bg-forest" : o === "revised" ? "bg-sun-deep" : o === "prompted" ? "bg-iris" : o === "supplied" ? "bg-coral" : o === "mixed" ? "bg-sun-deep" : "bg-muted-foreground";
const choiceLabel = (v: string | undefined) => relabelChoices.find((c) => c.value === v)?.label ?? "Not sure";
</script>

<template>
  <div class="space-y-12">
    <!-- Summary -->
    <section aria-labelledby="summary" class="space-y-6">
      <div class="grid gap-4 sm:gap-8" :style="{ gridTemplateColumns: `repeat(${stats.length}, minmax(0, 1fr))` }">
        <Reveal v-for="(s, i) in stats" :key="s.key" :index="i" :delay="0.1" class="space-y-1.5">
          <span class="font-display block text-5xl leading-none font-bold sm:text-6xl"><CountUp :to="s.value" :delay="200 + i * 120" /></span>
          <span class="flex items-start gap-2 text-sm leading-tight font-semibold"><span :class="['mt-1 size-2.5 shrink-0 rounded-full', s.dot]" /> {{ s.label }}</span>
          <span class="text-muted-foreground block pl-[18px] text-sm leading-snug">{{ s.hint }}</span>
        </Reveal>
      </div>
      <p id="summary" class="text-muted-foreground max-w-xl text-[17px] leading-relaxed">
        Across {{ attempts }} {{ attempts === 1 ? "attempt" : "attempts" }}<template v-if="hintsUsed"> and {{ hintsUsed }} {{ hintsUsed === 1 ? "hint" : "hints" }}</template>. This shows who wrote what, not what you understand.
      </p>
    </section>

    <!-- Gaps -->
    <section v-if="gaps.length" aria-labelledby="gaps" class="bg-card border-border rounded-3xl border p-6 shadow-small sm:p-8">
      <h2 id="gaps" class="font-display flex items-center gap-2.5 text-xl font-bold"><span class="bg-warning text-warning-foreground grid size-8 place-items-center rounded-full"><Flag class="size-4" /></span> Still open</h2>
      <p class="text-muted-foreground mt-2 text-[15px]">You finished without fixing:</p>
      <ul class="mt-4 space-y-3">
        <li v-for="g in gaps" :key="g" class="bg-muted rounded-xl px-4 py-3 text-base leading-snug font-semibold"><RichText :text="g" /></li>
      </ul>
      <UiButton variant="dark" class="mt-5" @click="emit('reopen')"><RotateCcw /> Reopen exercise</UiButton>
    </section>

    <!-- Evidence -->
    <section aria-labelledby="evidence">
      <h2 id="evidence" class="font-display mb-6 text-2xl font-bold">History</h2>

      <ol class="relative">
        <li v-for="(c, i) in contributions" :key="c.id" class="group relative grid grid-cols-[28px_minmax(0,1fr)] gap-x-4">
          <div class="flex flex-col items-center pt-1.5">
            <span :class="['size-3.5 rounded-full ring-4 ring-background', dotClass(origin(c))]" />
            <span v-if="i < contributions.length - 1" class="bg-foreground/12 mt-1 w-0.5 flex-1" aria-hidden="true" />
          </div>
          <Reveal :index="i" :delay="0.05" :y="8" class="pb-7">
            <div class="flex flex-wrap items-center gap-x-3 gap-y-1.5">
              <Tag :kind="origin(c)">{{ originLabels[origin(c)] }}</Tag>
              <h3 class="font-display text-lg font-bold">{{ c.title }}</h3>
            </div>
            <div class="mt-2 max-w-2xl text-[16px] leading-7"><RichText :text="c.evidence" /></div>

            <div class="mt-1.5 flex flex-wrap items-center gap-1">
              <UiButton v-if="c.step !== null" size="sm" variant="ghost" class="text-muted-foreground hover:text-foreground -ml-3.5" @click="emit('show', c.step!)">Show in attempt <ArrowRight /></UiButton>
              <UiButton v-else-if="c.target === 'tutor'" size="sm" variant="ghost" class="text-muted-foreground hover:text-foreground -ml-3.5" @click="emit('showTutor')">Show in tutor <ArrowRight /></UiButton>

              <!-- Correct a label that doesn't match what happened -->
              <template v-if="c.origin !== 'setting'">
                <p v-if="c.id in flags" class="text-muted-foreground flex items-center gap-1 text-sm">
                  You marked this as “{{ choiceLabel(flags[c.id]) }}”.
                  <UiButton size="sm" variant="link" class="h-auto px-1 text-sm" @click="relabel(flags, c.id, null)">Undo</UiButton>
                </p>
                <UiDropdownMenu v-else>
                  <UiDropdownMenuTrigger as-child>
                    <UiButton size="sm" variant="ghost" class="text-muted-foreground transition-opacity data-[state=open]:opacity-100 md:opacity-0 md:group-focus-within:opacity-100 md:group-hover:opacity-100">Not quite right?</UiButton>
                  </UiDropdownMenuTrigger>
                  <UiDropdownMenuContent align="start" class="w-72 rounded-2xl p-1.5">
                    <UiDropdownMenuLabel class="text-muted-foreground text-xs font-semibold">This was…</UiDropdownMenuLabel>
                    <UiDropdownMenuItem v-for="ch in relabelChoices" :key="ch.value" class="rounded-xl py-2.5" @select="relabel(flags, c.id, ch.value)">{{ ch.label }}</UiDropdownMenuItem>
                  </UiDropdownMenuContent>
                </UiDropdownMenu>
              </template>
            </div>
          </Reveal>
        </li>
      </ol>
    </section>
  </div>
</template>
