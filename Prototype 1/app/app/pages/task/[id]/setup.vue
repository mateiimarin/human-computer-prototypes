<script setup lang="ts">
import { ArrowLeft, ArrowRight, Check, ClipboardCheck, Info, Lightbulb, Lock, MessageCircleQuestion, PenLine, Sprout, Waypoints } from "@lucide/vue";
import type { Component } from "vue";
import type { StartApproach } from "~/data/types";
import { defaults, MAX_HINTS } from "~/data/exercises";
import { hintsLabel } from "~/domain/session";
import { phasePath } from "~/lib/journey";

definePageMeta({ layout: "session" });
const app = useApp();
const id = useTaskId();
const s = useSession();
const route = useRoute();
const router = useRouter();
const task = computed(() => app.task(id.value)!);
const assist = useAssistDialog();
useHead({ title: computed(() => `Set up · ${task.value.title}`) });

const answers = reactive<{ hints: number; starter: string; start: string }>({
  hints: s.value.started ? s.value.budget : defaults.budget,
  starter: s.value.starterGuidance ? "offer" : "wait",
  start: s.value.start,
});
const hintsModel = computed({
  get: () => [answers.hints],
  set: (v: number[] | undefined) => (answers.hints = v?.[0] ?? 0),
});
const conflict = computed(() => answers.hints === 0 && answers.start === "scaffold");

type ChoiceKey = "starter" | "start";
interface Choice {
  value: string;
  label: string;
  text: string;
}
interface Step {
  key: "hints" | ChoiceKey | "plan";
  eyebrow: string;
  title: string;
  lead: string;
  icon: Component;
  options?: readonly Choice[];
}

// One page per question, then the plan. Each page is its own entry in the browser history (?step=n).
const steps: readonly Step[] = [
  {
    key: "hints",
    eyebrow: "Hints",
    title: "How many hints do you want?",
    lead: "A hint is a small nudge towards the next idea. The tutor never hands you the full answer.",
    icon: Lightbulb,
  },
  {
    key: "starter",
    eyebrow: "Getting started",
    title: "When you don't know how to start",
    lead: "Blank pages can be hard. Choose whether the tutor speaks first.",
    icon: MessageCircleQuestion,
    options: [
      { value: "offer", label: "Show me a starter question", text: "The tutor opens with one question." },
      { value: "wait", label: "Wait until I ask", text: "The tutor stays closed until you open it." },
    ],
  },
  {
    key: "start",
    eyebrow: "Your attempt",
    title: "How do you want to begin?",
    lead: "Either way, every step is written by you.",
    icon: PenLine,
    options: [
      { value: "blank", label: "A blank page", text: "You write step 1 yourself." },
      { value: "scaffold", label: "Guided steps", text: "Each step has a short prompt to write against." },
    ],
  },
  {
    key: "plan",
    eyebrow: "Your plan",
    title: "Here's how the tutor will help",
    lead: "Check your choices, then start. There are no right or wrong answers.",
    icon: ClipboardCheck,
  },
];
const questionCount = steps.length - 1;

const step = computed(() => {
  const n = Number(route.query.step);
  return Number.isInteger(n) && n >= 1 && n <= steps.length ? n - 1 : 0;
});
const current = computed(() => steps[step.value]!);
const isPlan = computed(() => current.value.key === "plan");
const dir = ref<1 | -1>(1);
watch(step, (next, prev) => (dir.value = next >= prev ? 1 : -1));

function go(i: number) {
  if (i === step.value || i < 0 || i >= steps.length) return;
  router.push({ query: { ...route.query, step: i === 0 ? undefined : String(i + 1) } });
}
const canContinue = computed(() => !(current.value.key === "start" && conflict.value));
function next() {
  if (canContinue.value) go(step.value + 1);
}

// Move keyboard and screen-reader focus to the new question once it has slid in, and bring it into view.
const heading = ref<HTMLElement | null>(null);
function onEntered() {
  heading.value?.focus({ preventScroll: true });
}
watch(step, () => window.scrollTo({ top: 0, behavior: "smooth" }));

const tier = computed(() => {
  const n = answers.hints;
  if (n === 0) return { name: "Questions only", text: "No hints. The tutor helps only by asking you questions." };
  if (n <= 2) return { name: "A light touch", text: "Keep hints for the moments you are truly stuck." };
  if (n === 3) return { name: "Balanced", text: "Enough to get unstuck a few times without leaning on it." };
  return { name: "Extra support", text: "More room for help. Hints still come one at a time." };
});

// Before the first start this follows the choices live; afterwards it shows what was applied.
const plan = computed(() => {
  const live = s.value.started;
  const hints = live ? s.value.budget : answers.hints;
  const scaffold = (live ? s.value.start : answers.start) === "scaffold";
  const starter = live ? s.value.starterGuidance : answers.starter === "offer";
  return [
    {
      icon: Lightbulb,
      tone: "bg-cream text-[#7a4b00]",
      title: hints === 0 ? "No hints" : `Up to ${hintsLabel(hints)}`,
      text: hints === 0 ? "The tutor only asks questions." : "You get one hint at a time. Before each hint you answer two short questions. The tutor can also ask you questions.",
      edit: 0,
    },
    {
      icon: MessageCircleQuestion,
      tone: "bg-guidance text-guidance-foreground",
      title: starter ? "A starter question" : "The tutor waits",
      text: starter ? "If you begin on a blank page, the tutor opens with one question." : "The tutor stays closed until you open it.",
      edit: 1,
    },
    {
      icon: Sprout,
      tone: "bg-student text-student-foreground",
      title: scaffold ? "Guided steps" : "A blank page",
      text: scaffold ? "Each step has a short prompt to write against." : "You write step 1 yourself.",
      edit: 2,
    },
    {
      icon: Lock,
      tone: "bg-foreground text-background",
      title: "No full answers",
      text: "The tutor never gives the full solution, whatever you choose. You can change the number of hints later.",
      edit: null,
    },
  ];
});

function fixWithStarter() {
  answers.start = "blank";
  answers.starter = "offer";
}
function begin() {
  if (!s.value.started) {
    if (conflict.value) return;
    s.value.budget = answers.hints;
    s.value.start = answers.start as StartApproach;
    s.value.starterGuidance = answers.starter === "offer";
    s.value.started = true;
    if (answers.start === "blank" && answers.starter === "offer" && app.content(id.value)) {
      const q = app.content(id.value)!.starterQuestion;
      s.value.exchanges.push({ question: "", reply: q, step: 0 });
      s.value.chat.push({ role: "tutor", kind: "question", text: q, step: 0 });
    }
  }
  s.value.phase = "work";
  navigateTo(phasePath(id.value, "work"));
}
</script>

<template>
  <div v-if="s.started" class="mx-auto w-full max-w-[760px] px-5 pt-8 pb-24 sm:pt-14">
    <!-- After the first start: the applied plan, on one page -->
    <header class="space-y-3">
      <Reveal as="p" :y="8" class="text-muted-foreground text-sm font-semibold">{{ task.title }}</Reveal>
      <Reveal as="h1" :delay="0.04" class="font-display text-[2.2rem] leading-[1.05] font-bold text-balance sm:text-5xl">Help settings</Reveal>
      <Reveal as="p" :delay="0.08" class="text-muted-foreground text-lg">These apply to this exercise only.</Reveal>
    </header>
    <ul class="mt-9 grid gap-3 sm:grid-cols-2" aria-label="Your plan">
      <Reveal v-for="(line, i) in plan" :key="line.title" as="li" :index="i" :delay="0.12" class="plan-card">
        <span :class="['grid size-11 shrink-0 place-items-center rounded-2xl', line.tone]"><component :is="line.icon" class="size-5" /></span>
        <span class="min-w-0">
          <span class="font-display block text-lg leading-tight font-bold">{{ line.title }}</span>
          <span class="text-muted-foreground mt-1 block text-[15px] leading-snug">{{ line.text }}</span>
        </span>
      </Reveal>
    </ul>
    <div class="mt-10 flex flex-wrap items-center justify-between gap-3">
      <UiButton variant="outline" size="lg" @click="assist.open.value = true"><Waypoints /> Change hints</UiButton>
      <UiButton size="xl" @click="begin">Back to my attempt <ArrowRight /></UiButton>
    </div>
  </div>

  <div v-else class="mx-auto flex min-h-[calc(100dvh-72px)] w-full max-w-[760px] flex-col px-5 pt-6 sm:pt-10">
    <!-- Before the first start: one page per question -->
    <header class="space-y-5">
      <div class="flex items-end justify-between gap-4">
        <div>
          <p class="text-muted-foreground text-sm font-semibold">{{ task.title }}</p>
          <h1 class="font-display mt-1 text-2xl leading-tight font-bold sm:text-[1.7rem]">How the tutor helps</h1>
        </div>
        <p class="text-muted-foreground shrink-0 text-sm font-semibold tabular-nums" aria-live="polite">
          {{ isPlan ? "Ready to start" : `Question ${step + 1} of ${questionCount}` }}
        </p>
      </div>
      <!-- Segmented progress: earlier pages can be revisited -->
      <ol class="flex gap-1.5" aria-label="Set-up progress">
        <li v-for="(st, i) in steps" :key="st.key" class="flex-1">
          <button
            type="button"
            class="group block w-full py-2 disabled:cursor-default"
            :disabled="i >= step"
            :aria-current="i === step ? 'step' : undefined"
            :aria-label="`${i < questionCount ? `Question ${i + 1}` : 'Plan'}: ${st.eyebrow}${i < step ? ' (go back)' : ''}`"
            @click="go(i)"
          >
            <span class="bg-foreground/10 relative block h-1.5 overflow-hidden rounded-full">
              <span
                :class="['absolute inset-y-0 left-0 rounded-full transition-[width,background-color] duration-500 ease-[var(--ease-enter)]', i < step ? 'bg-foreground group-hover:bg-foreground/70 w-full' : i === step ? 'bg-primary w-full' : 'w-0']"
              />
            </span>
          </button>
        </li>
      </ol>
    </header>

    <div class="relative flex-1 pt-8 sm:pt-12">
      <Transition :name="dir > 0 ? 'q-next' : 'q-prev'" mode="out-in" @after-enter="onEntered">
        <section :key="current.key" :aria-labelledby="`q-${current.key}`" class="pb-10">
          <div class="flex items-center gap-2.5">
            <span class="bg-card grid size-9 place-items-center rounded-xl shadow-sm"><component :is="current.icon" class="size-[18px]" /></span>
            <span class="text-muted-foreground text-sm font-semibold tracking-wide uppercase">{{ current.eyebrow }}</span>
          </div>
          <h2 :id="`q-${current.key}`" ref="heading" tabindex="-1" class="font-display mt-4 text-[2.1rem] leading-[1.05] font-bold text-balance outline-none sm:text-5xl">
            {{ current.title }}
          </h2>
          <p class="text-muted-foreground mt-3 max-w-[56ch] text-lg leading-relaxed">{{ current.lead }}</p>

          <!-- 1. Hints -->
          <div v-if="current.key === 'hints'" class="mt-9">
            <Reveal :delay="0.1" class="bg-card rounded-[1.75rem] p-6 shadow-md sm:p-8">
              <div class="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
                <div class="flex items-baseline gap-3">
                  <span class="relative inline-grid h-[4.5rem] min-w-[2.8ch] overflow-hidden">
                    <Transition name="num" mode="out-in">
                      <span :key="answers.hints" class="font-display text-[4.5rem] leading-none font-bold tabular-nums">{{ answers.hints }}</span>
                    </Transition>
                  </span>
                  <span class="font-display text-2xl font-bold" aria-live="polite">{{ answers.hints === 1 ? "hint" : "hints" }}<span class="sr-only">: {{ hintsLabel(answers.hints) }}</span></span>
                </div>
                <!-- Hint tokens: a picture of the allowance -->
                <div class="flex gap-1.5" aria-hidden="true">
                  <span
                    v-for="n in MAX_HINTS"
                    :key="n"
                    :class="['grid size-9 place-items-center rounded-xl border-2 transition-all duration-300 ease-[var(--ease-spring)] sm:size-10', n <= answers.hints ? 'bg-primary border-primary scale-100 shadow-[var(--shadow-glow)]' : 'border-foreground/12 border-dashed scale-90']"
                    :style="{ transitionDelay: `${(n - 1) * 30}ms` }"
                  >
                    <Lightbulb :class="['size-4 transition-opacity', n <= answers.hints ? 'opacity-100' : 'opacity-25']" />
                  </span>
                </div>
              </div>

              <UiSlider v-model="hintsModel" :min="0" :max="MAX_HINTS" :step="1" label="Number of hints" class="mt-8 py-2" />
              <div class="text-muted-foreground mt-1 flex justify-between text-sm font-semibold" aria-hidden="true">
                <button
                  v-for="n in MAX_HINTS + 1"
                  :key="n"
                  type="button"
                  tabindex="-1"
                  :class="['-mx-2 rounded-lg px-2 py-1 transition-colors hover:text-foreground', n - 1 === answers.hints && 'text-foreground']"
                  @click="answers.hints = n - 1"
                >
                  {{ n - 1 }}
                </button>
              </div>

              <div class="bg-background mt-6 rounded-2xl px-5 py-4">
                <Transition name="fade" mode="out-in">
                  <p :key="tier.name" class="text-[15px] leading-snug">
                    <span class="font-display font-bold">{{ tier.name }}.</span> <span class="text-muted-foreground">{{ tier.text }}</span>
                  </p>
                </Transition>
              </div>
            </Reveal>
          </div>

          <!-- 2 and 3. Choices -->
          <div v-else-if="current.options" class="mt-9">
            <UiRadioGroup v-model="answers[current.key as ChoiceKey]" class="grid gap-4 sm:grid-cols-2" :aria-labelledby="`q-${current.key}`">
              <Reveal v-for="(o, oi) in current.options" :key="o.value" :index="oi" :delay="0.1">
                <label :for="`${current.key}-${o.value}`" class="choice-card group">
                  <!-- Preview of what this choice looks like in the workspace -->
                  <span class="choice-preview" aria-hidden="true">
                    <template v-if="o.value === 'offer'">
                      <span class="bg-guidance text-guidance-foreground absolute top-5 left-5 max-w-[80%] rounded-2xl rounded-tl-md px-3.5 py-2.5 text-[13px] leading-snug font-medium shadow-sm">
                        <span class="block text-[11px] font-bold tracking-wide uppercase opacity-70">Tutor</span>
                        What's the first thing you notice?
                      </span>
                    </template>
                    <template v-else-if="o.value === 'wait'">
                      <span class="bg-card absolute right-5 bottom-5 flex items-center gap-2 rounded-full px-3.5 py-2 text-[13px] font-semibold shadow-sm">
                        <MessageCircleQuestion class="text-iris size-4" /> Ask the tutor
                      </span>
                      <span class="bg-foreground/10 absolute top-6 left-5 h-2 w-24 rounded-full" />
                      <span class="bg-foreground/10 absolute top-10 left-5 h-2 w-16 rounded-full" />
                    </template>
                    <template v-else-if="o.value === 'blank'">
                      <span class="bg-card absolute inset-x-5 top-5 bottom-0 rounded-t-xl px-4 pt-3 shadow-sm">
                        <span class="text-muted-foreground block text-[11px] font-bold tracking-wide uppercase">Step 1</span>
                        <span class="caret mt-2 block h-4 w-0.5 rounded-full bg-foreground/70" />
                      </span>
                    </template>
                    <template v-else>
                      <span class="bg-card absolute inset-x-5 top-5 bottom-0 space-y-2.5 rounded-t-xl px-4 pt-3 shadow-sm">
                        <span v-for="n in 3" :key="n" class="flex items-center gap-2">
                          <span class="bg-student text-student-foreground grid size-4 place-items-center rounded-full text-[10px] font-bold">{{ n }}</span>
                          <span class="bg-foreground/10 h-2 rounded-full" :style="{ width: `${[70, 52, 62][n - 1]}%` }" />
                        </span>
                      </span>
                    </template>
                  </span>
                  <span class="flex items-start justify-between gap-3 p-5">
                    <span>
                      <span class="font-display block text-lg leading-tight font-bold">{{ o.label }}</span>
                      <span class="text-muted-foreground mt-1 block text-[15px] leading-snug">{{ o.text }}</span>
                      <span v-if="o.value === 'scaffold' && answers.hints === 0" class="bg-warning text-warning-foreground mt-2.5 inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold">Needs at least 1 hint</span>
                    </span>
                    <UiRadioGroupItem :id="`${current.key}-${o.value}`" :value="o.value" class="choice-radio">
                      <Check class="size-3.5" stroke-width="3" />
                    </UiRadioGroupItem>
                  </span>
                </label>
              </Reveal>
            </UiRadioGroup>

            <Transition name="fade">
              <UiAlert v-if="current.key === 'start' && conflict" class="bg-guidance text-guidance-foreground mt-5 rounded-3xl border-0 p-5">
                <Info />
                <UiAlertTitle class="font-display text-lg font-bold">Guided steps need hints</UiAlertTitle>
                <UiAlertDescription class="text-guidance-foreground/90">
                  <p>You chose no hints, but guided steps use them. Change one of the two:</p>
                  <div class="mt-4 flex flex-wrap gap-2">
                    <UiButton type="button" size="sm" variant="dark" @click="fixWithStarter">Use a blank page instead</UiButton>
                    <UiButton type="button" size="sm" variant="outline" @click="answers.hints = defaults.budget">Allow {{ defaults.budget }} hints</UiButton>
                  </div>
                </UiAlertDescription>
              </UiAlert>
            </Transition>
          </div>

          <!-- 4. The plan -->
          <ul v-else class="mt-9 grid gap-3 sm:grid-cols-2" aria-label="Your plan">
            <Reveal v-for="(line, i) in plan" :key="line.title" as="li" :index="i" :delay="0.08" class="plan-card">
              <span :class="['grid size-11 shrink-0 place-items-center rounded-2xl', line.tone]"><component :is="line.icon" class="size-5" /></span>
              <span class="min-w-0 flex-1">
                <span class="font-display block text-lg leading-tight font-bold">{{ line.title }}</span>
                <span class="text-muted-foreground mt-1 block text-[15px] leading-snug">{{ line.text }}</span>
                <button
                  v-if="line.edit !== null"
                  type="button"
                  class="text-foreground decoration-foreground/30 hover:decoration-foreground mt-2.5 text-sm font-semibold underline underline-offset-4"
                  :aria-label="`Change: ${steps[line.edit]!.title}`"
                  @click="go(line.edit)"
                >
                  Change
                </button>
              </span>
            </Reveal>
          </ul>
        </section>
      </Transition>
    </div>

    <!-- Navigation sits at the same place on every page -->
    <footer class="pt-2 pb-8 sm:pb-12">
      <div class="flex items-center justify-between gap-3">
        <Transition name="fade">
          <UiButton v-if="step > 0" variant="ghost" size="lg" @click="go(step - 1)"><ArrowLeft /> Back</UiButton>
        </Transition>
        <UiButton v-if="!isPlan" size="xl" class="ml-auto" :disabled="!canContinue" @click="next">Continue <ArrowRight /></UiButton>
        <UiButton v-else size="xl" class="ml-auto" :disabled="conflict" @click="begin">Start working <ArrowRight /></UiButton>
      </div>
    </footer>
  </div>
</template>

<style scoped>
/* Pages slide in the direction of travel */
.q-next-enter-active,
.q-prev-enter-active {
  transition:
    opacity 380ms var(--ease-enter),
    transform 520ms var(--ease-enter),
    filter 380ms var(--ease-enter);
}
.q-next-leave-active,
.q-prev-leave-active {
  transition:
    opacity 170ms var(--ease-exit),
    transform 200ms var(--ease-exit),
    filter 170ms var(--ease-exit);
}
.q-next-enter-from {
  opacity: 0;
  transform: translateX(56px);
  filter: blur(6px);
}
.q-next-leave-to {
  opacity: 0;
  transform: translateX(-36px);
  filter: blur(4px);
}
.q-prev-enter-from {
  opacity: 0;
  transform: translateX(-56px);
  filter: blur(6px);
}
.q-prev-leave-to {
  opacity: 0;
  transform: translateX(36px);
  filter: blur(4px);
}

/* The hint count rolls up or down */
.num-enter-active {
  transition:
    transform 320ms var(--ease-spring),
    opacity 220ms ease-out;
}
.num-leave-active {
  transition:
    transform 140ms ease-in,
    opacity 120ms ease-in;
}
.num-enter-from {
  transform: translateY(60%);
  opacity: 0;
}
.num-leave-to {
  transform: translateY(-60%);
  opacity: 0;
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 220ms ease;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

.choice-card {
  display: flex;
  height: 100%;
  flex-direction: column;
  overflow: hidden;
  border-radius: var(--corner-major);
  border: 2px solid color-mix(in srgb, var(--foreground) 8%, transparent);
  background: var(--card);
  box-shadow: var(--shadow-small);
  transition:
    border-color var(--duration-normal) ease,
    box-shadow var(--duration-normal) ease,
    transform var(--duration-normal) var(--ease-enter);
}
.choice-card:hover {
  border-color: color-mix(in srgb, var(--foreground) 22%, transparent);
  box-shadow: var(--shadow-medium);
  transform: translateY(-2px);
}
.choice-card:has([data-state="checked"]) {
  border-color: var(--foreground);
  box-shadow: var(--shadow-medium);
}
.choice-card:has(:focus-visible) {
  outline: var(--focus-width) solid var(--ring);
  outline-offset: 3px;
}
.choice-preview {
  position: relative;
  display: block;
  height: 7.5rem;
  overflow: hidden;
  background: var(--secondary);
  transition: background-color var(--duration-normal) ease;
}
.choice-card:has([data-state="checked"]) .choice-preview {
  background: var(--cream);
}
.choice-card :deep(.choice-radio) {
  display: grid;
  place-items: center;
  width: 1.75rem;
  height: 1.75rem;
  margin-top: 0.125rem;
  border-width: 2px;
  border-color: color-mix(in srgb, var(--foreground) 20%, transparent);
  box-shadow: none;
  color: var(--background);
  transition:
    background-color var(--duration-normal) ease,
    border-color var(--duration-normal) ease;
}
.choice-card :deep(.choice-radio[data-state="checked"]) {
  background: var(--foreground);
  border-color: var(--foreground);
}
.choice-card :deep(.choice-radio [data-slot="radio-group-indicator"]) {
  animation: pop 320ms var(--ease-spring) both;
}
@keyframes pop {
  from {
    transform: scale(0.3);
    opacity: 0;
  }
  to {
    transform: scale(1);
    opacity: 1;
  }
}

.caret {
  animation: blink 1.1s steps(2, start) infinite;
}
@keyframes blink {
  to {
    visibility: hidden;
  }
}

.plan-card {
  display: flex;
  align-items: flex-start;
  gap: 1rem;
  border-radius: var(--corner-card);
  background: var(--card);
  padding: 1.25rem;
  box-shadow: var(--shadow-small);
}
</style>
