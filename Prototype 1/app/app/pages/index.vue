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
    <header class="relative flex flex-col gap-6 overflow-hidden rounded-[2rem] bg-[image:var(--grad-sunrise)] p-7 sm:flex-row sm:items-end sm:justify-between sm:p-9">
      <HeroSun />
      <div class="relative space-y-1.5">
        <Reveal as="h1" class="font-display text-[2.25rem] leading-[1.05] font-bold sm:text-[2.75rem]">Exercises</Reveal>
        <Reveal as="p" :delay="0.05" class="text-foreground/75 text-[15px] font-medium">
          {{ sections.length }} {{ sections.length === 1 ? "chapter" : "chapters" }} · {{ courseTasks.length }}
          {{ courseTasks.length === 1 ? "exercise" : "exercises" }}
          <template v-if="activeCount"> · {{ activeCount }} in progress</template>
          <template v-if="finishedCount"> · {{ finishedCount }} finished</template>
        </Reveal>
      </div>

      <!-- Course selector -->
      <Reveal :delay="0.08" class="relative w-full sm:w-auto">
        <label for="course-selector" class="text-foreground/75 mb-1.5 block text-sm font-semibold">Course</label>
        <UiSelect v-model="selectedCourse">
          <UiSelectTrigger
            id="course-selector"
            aria-label="Select course"
            class="bg-card h-11 w-full min-w-[260px] rounded-full border-0 px-4 text-sm font-semibold shadow-md sm:w-auto"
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
    <div :key="selectedCourse" class="space-y-10">
      <section v-for="(section, si) in sections" :key="section.topic" :aria-labelledby="`chapter-${si}`" class="space-y-3">
        <div class="flex items-baseline justify-between">
          <h2 :id="`chapter-${si}`" class="font-display text-lg font-bold">
            {{ section.topic }}
          </h2>
          <span class="text-muted-foreground text-sm tabular-nums">
            {{ section.items.length }} {{ section.items.length === 1 ? "exercise" : "exercises" }}
          </span>
        </div>

        <ol class="space-y-2">
          <li v-for="t in section.items" :key="t.id">
            <NuxtLink
              :to="target(t.id)"
              class="bg-muted hover:bg-secondary-hover group flex items-center gap-4 rounded-2xl px-5 py-4 transition-colors"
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
                class="bg-brand/20 grid size-5 shrink-0 place-items-center rounded-full"
                aria-hidden="true"
              >
                <span class="bg-brand size-2 rounded-full" />
              </span>
              <Circle v-else class="text-foreground/25 group-hover:text-foreground/45 size-5 shrink-0 transition-colors" :stroke-width="1.75" aria-hidden="true" />

              <span class="min-w-0 flex-1">
                <span class="text-foreground block text-base leading-snug font-semibold text-pretty">{{ t.title }}</span>
                <!-- Concepts shown without help: subtle inline dots only once started -->
                <span v-if="chips(t.id).length" class="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5">
                  <span v-for="c in chips(t.id)" :key="c.label" class="text-muted-foreground inline-flex items-center gap-1.5 text-xs font-medium">
                    <span class="size-1.5 rounded-full" :class="conceptDot[c.status]" aria-hidden="true" />
                    {{ c.label }}
                  </span>
                </span>
              </span>

              <span
                class="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold transition-all"
                :class="
                  app.status(t.id) === 'finished'
                    ? 'bg-student text-student-foreground'
                    : app.status(t.id) === 'inprogress'
                      ? 'bg-primary text-primary-foreground group-hover:bg-primary-hover pr-3'
                      : 'bg-card text-foreground shadow-xs'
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
