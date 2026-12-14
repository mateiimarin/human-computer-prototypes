<script setup lang="ts">
import { ArrowRight, BookOpen, Check, Circle } from "@lucide/vue";
import type { Task } from "~/data/types";
import { phasePath } from "~/lib/journey";
import { conceptChips } from "~/domain/session";

useHead({ title: "Exercises · Attempt First" });
const app = useApp();

const selectedCourse = computed({
  get: () => app.state.value.selectedCourse,
  set: (v: string) => (app.state.value.selectedCourse = v),
});

const courseTasks = computed(() => app.tasks.filter((t) => t.course === selectedCourse.value));

/** Exercises in the selected course grouped by concept/chapter, preserving catalog order. */
const sections = computed(() => {
  const map = new Map<string, Task[]>();
  for (const t of courseTasks.value) {
    const list = map.get(t.topic) ?? [];
    list.push(t);
    map.set(t.topic, list);
  }
  return [...map.entries()].map(([topic, items]) => ({ topic, items }));
});

const activeCount = computed(() => courseTasks.value.filter((t) => app.status(t.id) === "inprogress").length);
const finishedCount = computed(() => courseTasks.value.filter((t) => app.status(t.id) === "finished").length);

const statusLabel = { new: "Start", inprogress: "Continue", finished: "View reflection" } as const;
const conceptDot = { "not-attempted": "bg-foreground/15", assisted: "bg-sun-deep", demonstrated: "bg-forest" } as const;

/** Concept chips: only shown once an exercise has been started, so a fresh row stays plain (G36). */
function chips(id: string) {
  const s = app.session(id);
  const content = app.content(id);
  if (!s || !content || app.status(id) === "new") return [];
  return conceptChips(s, content);
}

/** New exercises open on their description; the others go straight to where the student left off. */
function target(id: string) {
  const status = app.status(id);
  const s = app.session(id);
  if (status === "finished") return phasePath(id, "reflect");
  if (status === "inprogress" && s) return phasePath(id, s.phase);
  return `/task/${id}`;
}
</script>

<template>
  <div class="space-y-8">
    <header class="flex flex-col gap-5 border-b border-border/80 pb-6 sm:flex-row sm:items-end sm:justify-between">
      <div class="space-y-1.5">
        <Reveal as="h1" class="font-display text-[2.2rem] leading-[1.06] font-bold sm:text-[2.65rem]">Exercises</Reveal>
        <Reveal as="p" :delay="0.05" class="text-muted-foreground text-[15px]">
          {{ sections.length }} {{ sections.length === 1 ? "chapter" : "chapters" }} · {{ courseTasks.length }}
          {{ courseTasks.length === 1 ? "exercise" : "exercises" }}
          <template v-if="activeCount"> · {{ activeCount }} in progress</template>
          <template v-if="finishedCount"> · {{ finishedCount }} finished</template>
        </Reveal>
      </div>

      <!-- Course selector -->
      <Reveal :delay="0.08" class="w-full sm:w-auto">
        <label for="course-selector" class="text-muted-foreground mb-1.5 block text-[11px] font-semibold tracking-wider uppercase">Course</label>
        <UiSelect v-model="selectedCourse">
          <UiSelectTrigger
            id="course-selector"
            aria-label="Select course"
            class="bg-card border-border/90 hover:border-foreground/25 h-11 w-full min-w-[260px] rounded-xl px-3.5 text-sm font-semibold shadow-small sm:w-auto"
          >
            <span class="flex items-center gap-2.5 truncate">
              <BookOpen class="text-muted-foreground size-4 shrink-0" />
              <UiSelectValue placeholder="Choose a course" />
            </span>
          </UiSelectTrigger>
          <UiSelectContent align="end" class="min-w-[260px] rounded-xl p-1">
            <UiSelectItem v-for="course in app.courses" :key="course" :value="course" class="rounded-lg py-2.5 text-sm font-medium">
              {{ course }}
            </UiSelectItem>
          </UiSelectContent>
        </UiSelect>
      </Reveal>
    </header>

    <!-- Exercises grouped by concept / chapter -->
    <div :key="selectedCourse" class="space-y-7">
      <section v-for="(section, si) in sections" :key="section.topic" :aria-labelledby="`chapter-${si}`" class="space-y-2.5">
        <div class="flex items-center justify-between px-1">
          <h2 :id="`chapter-${si}`" class="text-muted-foreground text-xs font-bold tracking-wider uppercase">
            {{ section.topic }}
          </h2>
          <span class="text-muted-foreground/75 text-xs font-medium tabular-nums">
            {{ section.items.length }} {{ section.items.length === 1 ? "exercise" : "exercises" }}
          </span>
        </div>

        <ol class="bg-card border-border/75 divide-border/60 divide-y overflow-hidden rounded-2xl border shadow-small">
          <li v-for="t in section.items" :key="t.id">
            <NuxtLink
              :to="target(t.id)"
              class="hover:bg-muted/45 group flex items-center gap-3.5 px-5 py-3.5 transition-colors"
            >
              <!-- Subtle status marker -->
              <span
                v-if="app.status(t.id) === 'finished'"
                class="bg-forest/15 text-forest grid size-5 shrink-0 place-items-center rounded-full"
                aria-hidden="true"
              >
                <Check class="size-3" :stroke-width="3" />
              </span>
              <span
                v-else-if="app.status(t.id) === 'inprogress'"
                class="bg-sun-deep/20 grid size-5 shrink-0 place-items-center rounded-full"
                aria-hidden="true"
              >
                <span class="bg-sun-deep size-2 rounded-full" />
              </span>
              <Circle v-else class="text-foreground/20 group-hover:text-foreground/40 size-4 shrink-0 transition-colors" :stroke-width="2" aria-hidden="true" />

              <span class="min-w-0 flex-1">
                <span class="text-foreground block truncate text-[15.5px] leading-snug font-semibold">{{ t.title }}</span>
                <!-- Concepts shown without help: subtle inline dots only once started -->
                <span v-if="chips(t.id).length" class="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5">
                  <span v-for="c in chips(t.id)" :key="c.label" class="text-muted-foreground inline-flex items-center gap-1.5 text-xs font-medium">
                    <span class="size-1.5 rounded-full" :class="conceptDot[c.status]" aria-hidden="true" />
                    {{ c.label }}
                  </span>
                </span>
              </span>

              <span
                class="inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-all"
                :class="
                  app.status(t.id) === 'finished'
                    ? 'bg-student text-student-foreground'
                    : app.status(t.id) === 'inprogress'
                      ? 'bg-cream text-[#7a4b00]'
                      : 'text-muted-foreground group-hover:text-foreground group-hover:bg-foreground/6'
                "
              >
                {{ statusLabel[app.status(t.id)] }}
                <ArrowRight
                  v-if="app.status(t.id) !== 'finished'"
                  class="size-3.5 transition-transform group-hover:translate-x-0.5"
                />
              </span>
            </NuxtLink>
          </li>
        </ol>
      </section>
    </div>
  </div>
</template>
