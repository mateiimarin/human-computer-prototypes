<script setup lang="ts">
import { ArrowRight, BookOpenText, Compass, Lightbulb, Lock, Send, SearchCheck, Timer, Users } from "@lucide/vue";
import { useIntervalFn } from "@vueuse/core";
import { HINT_COOLDOWN_SECONDS } from "~/data/exercises";
import type { TaskContent } from "~/data/types";
import {
  answerQuestion,
  answerRequest,
  contributionEntries,
  deliverHint,
  displayOrigin,
  hasPendingQuestion,
  hasWork,
  hintCooldownLeft,
  hintsLabel,
  isHintRequest,
  isQuestion,
  nextStepToTry,
  originLabels,
  remainingHints,
  requestHint,
  tutorSays,
  youSay,
} from "~/domain/session";
import type { TutorMode } from "~/composables/useAi";

/**
 * The tutor sidebar, laid out as the Milestone 3 optimization chose (notebook section 11):
 * "Who thought it?" stacked at the top and always open (variant A only), the chat below it, quick actions
 * right above the chat input, and no hint button: hints are asked for in the chat.
 */
const props = defineProps<{ content: TaskContent; sheet?: boolean }>();
const emit = defineEmits<{ focusStep: [step: number] }>();

const s = useSession();
const ai = useAi();
const { config: variant } = useVariant();
const notice = ref("");
const thinking = ref(false);
const scroller = ref<HTMLElement>();
const entries = computed(() => contributionEntries(s.value, props.content));
const pending = computed(() => hasPendingQuestion(s.value));

/** The step "Check my step" checks: the one last worked in, else the last one written. */
const checkStep = computed(() => {
  const a = s.value.activeStep;
  if (a !== null && s.value.blocks[a]?.trim()) return a;
  const last = s.value.blocks.map((b) => !!b.trim()).lastIndexOf(true);
  return last === -1 ? null : last;
});

/** Replaces the hint button: one line on how to get a hint and how many are left. */
const hintLine = computed(() => {
  if (s.value.budget === 0) return "Hints are off for this exercise.";
  const left = remainingHints(s.value);
  if (left === 0) return `No hints left (${hintsLabel(s.value.budget)} used).`;
  return `Need a hint? Type “hint”. ${left} of ${hintsLabel(s.value.budget)} left.`;
});

/**
 * The wait after a hint: counted from the time stored in the session, so it survives a reload, and checked against
 * the wall clock, so a backgrounded tab can't stretch or skip it.
 */
const now = ref(Date.now());
useIntervalFn(() => (now.value = Date.now()), 250);
const cooldownTotal = HINT_COOLDOWN_SECONDS * 1000;
const cooldown = computed(() => (s.value.budget > 0 && remainingHints(s.value) > 0 ? hintCooldownLeft(s.value, now.value) : 0));
const cooldownSeconds = computed(() => Math.ceil(cooldown.value / 1000));
const readyNotice = ref("");
watch(
  () => cooldown.value > 0,
  (waiting, was) => {
    if (was && !waiting) readyNotice.value = `Hint ${s.value.revealedHints.length + 1} can be asked for now.`;
    else if (waiting) readyNotice.value = "";
  },
);

const request = computed({
  get: () => s.value.tutorDraft,
  set: (v) => (s.value.tutorDraft = v),
});
const placeholder = computed(() =>
  pending.value ? `Answer to unlock hint ${s.value.revealedHints.length + 1}…` : "Ask the tutor, or type “hint”…",
);

function toBottom() {
  nextTick(() => scroller.value?.scrollTo({ top: scroller.value.scrollHeight, behavior: "smooth" }));
}
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * The AI couldn't answer: take the student's message back out of the chat (a typed one goes back into the box,
 * so it can be sent again) and say what went wrong. No hint is used up.
 */
function failed(typed: string, quickAction: boolean, error: string) {
  const last = s.value.chat.at(-1);
  if (last?.role === "you" && last.text === typed) s.value.chat.pop();
  if (!quickAction) request.value = typed;
  notice.value = `The tutor couldn't answer. ${error}`;
}

/**
 * One message from the student. While the tutor waits for an answer to unlock a hint, typed text is that
 * answer; a hint request, a request for the answer or a quick action is still treated as what it is.
 */
async function send(raw: string, opts: { about?: number | null; mode?: TutorMode } = {}) {
  const typed = raw.trim();
  if (!typed || thinking.value) {
    if (!typed) notice.value = pending.value ? "Write an answer first. It isn't marked." : "Type a message, or use one of the quick actions.";
    return;
  }
  notice.value = "";
  request.value = "";
  const about = opts.about ?? null;
  const past = ai.history(s.value);
  youSay(s.value, typed, about);
  thinking.value = true;
  toBottom();

  try {
    if (!opts.mode && isHintRequest(typed)) {
      const n = requestHint(s.value, props.content);
      if (n) {
        const r = await ai.hint(s.value, n, past);
        if (r.error !== undefined) failed(typed, false, r.error);
        else deliverHint(s.value, props.content, n, r.data.text);
      } else await wait(400);
    } else if (!opts.mode && pending.value && !answerRequest.test(typed) && !isQuestion(typed)) {
      // Answering the unlock question is local: any non-empty answer counts, nothing is marked.
      // A question goes to the tutor instead, and the unlock question stays open.
      await wait(500);
      answerQuestion(s.value, props.content, typed);
    } else {
      const mode = opts.mode ?? "chat";
      const res = await ai.tutor(s.value, mode, typed, about, past);
      if (res.error !== undefined) return failed(typed, !!opts.mode, res.error);
      const r = res.data;
      const step = r.step ?? (mode === "notation" ? null : nextStepToTry(s.value, props.content));
      s.value.exchanges.push({ question: typed, reply: r.text, about, step, locked: r.locked });
      tutorSays(s.value, r.text, step, r.locked);
    }
  } finally {
    thinking.value = false;
    toBottom();
  }
}

function quick(mode: Exclude<TutorMode, "chat">) {
  if (mode === "check") {
    const n = checkStep.value;
    if (n === null) {
      notice.value = "Write a step first, then the tutor can check it.";
      return;
    }
    return send(`Check my step ${n + 1}.`, { about: n, mode });
  }
  if (mode === "start") return send("I don't know where to start.", { mode });
  return send("Explain this notation.", { about: s.value.activeStep, mode });
}

/** Test aid: the prepared text for whatever the tutor is waiting for. */
function fillSample() {
  if (pending.value) request.value = s.value.gate === "reasoning" ? props.content.sampleAnswers.plan : props.content.sampleAnswers.recall;
  else {
    const list = props.content.tutor.suggestions.slice(0, 2);
    request.value = list[s.value.exchanges.filter((e) => e.question).length % list.length]!;
  }
  nextTick(() => document.getElementById("tutor-input")?.focus());
}
const dot = (o: string) =>
  o === "you" ? "bg-forest" : o === "revised" ? "bg-sun-deep" : o === "prompted" ? "bg-iris" : o === "supplied" ? "bg-coral" : o === "mixed" ? "bg-sun-deep" : "bg-muted-foreground";
const quickClass = "bg-card hover:bg-foreground/5 inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[13px] font-semibold transition-colors disabled:opacity-50";
</script>

<template>
  <div class="flex h-full min-h-0 flex-col">
    <!-- WHO THOUGHT IT: stacked over the tutor and always open (variant A) -->
    <section v-if="variant.whoThoughtIt" aria-labelledby="who-title" class="flex max-h-[34%] min-h-[150px] flex-none flex-col border-b" :class="sheet ? 'pr-10' : ''">
      <h2 id="who-title" class="flex items-center gap-2 px-5 pt-5 pb-2 text-sm font-bold">
        <Users class="text-iris size-4" /> Who thought it? <span class="text-muted-foreground font-medium">{{ entries.length }}</span>
      </h2>
      <div class="min-h-0 flex-1 overflow-y-auto px-5 pb-4">
        <p v-if="!entries.length" class="text-muted-foreground text-sm leading-relaxed">Nothing yet. Steps you write, hints and tutor questions appear here, with who they came from.</p>
        <ol v-else>
          <li v-for="(c, i) in entries" :key="c.id" class="grid grid-cols-[12px_minmax(0,1fr)] gap-x-3">
            <div class="flex flex-col items-center pt-1.5">
              <span class="size-2 rounded-full" :class="dot(displayOrigin(c, s.flags))" />
              <span v-if="i < entries.length - 1" class="bg-foreground/15 mt-1 w-px flex-1" aria-hidden="true" />
            </div>
            <div class="min-w-0 pb-3">
              <p class="flex flex-wrap items-baseline justify-between gap-x-2">
                <button v-if="c.step !== null" class="font-display text-left text-sm font-bold underline-offset-4 hover:underline" @click="emit('focusStep', c.step!)">{{ c.title }}</button>
                <span v-else class="font-display text-sm font-bold">{{ c.title }}</span>
                <span class="text-muted-foreground text-xs font-semibold">{{ originLabels[displayOrigin(c, s.flags)] }}</span>
              </p>
              <div class="text-muted-foreground line-clamp-1 text-[13px] leading-5"><RichText :text="c.evidence" /></div>
            </div>
          </li>
        </ol>
      </div>
    </section>

    <!-- TUTOR: one chat -->
    <h2 class="border-foreground/8 mx-5 flex flex-none items-center gap-2 border-b pt-4 pb-2 text-sm font-bold" :class="sheet && !variant.whoThoughtIt ? 'mr-14 pt-5' : ''">Tutor</h2>
    <div ref="scroller" class="min-h-0 flex-1 overflow-y-auto px-5 pt-3 pb-4" aria-live="polite" aria-label="Chat with the tutor">
      <p v-if="!s.chat.length" class="text-muted-foreground text-[15px] leading-relaxed">
        Say what you tried or where you're stuck, or use a quick action below. The tutor replies with a question, not the answer.
      </p>

      <UiMessageGroup class="gap-4">
        <UiMessage v-for="(m, i) in s.chat" :key="i" :align="m.role === 'you' ? 'end' : 'start'">
          <UiMessageContent>
            <!-- Only the student's own messages sit in a bubble; the tutor writes plain text -->
            <UiBubble v-if="m.role === 'you'" variant="default" align="end">
              <UiBubbleContent>{{ m.text }}</UiBubbleContent>
            </UiBubble>
            <div v-else class="space-y-1 text-[15px] leading-relaxed">
              <p v-if="m.kind === 'hint'" class="flex items-center gap-1.5 text-sm font-bold"><Lightbulb class="size-4" /> Hint {{ m.hint }}</p>
              <p v-if="m.locked" class="text-muted-foreground flex items-center gap-1.5 text-xs font-semibold"><Lock class="size-3" /> Full answer withheld</p>
              <RichText :text="m.text" />
              <button
                v-if="m.step != null"
                class="text-foreground mt-1 flex items-center gap-1 text-sm font-semibold underline underline-offset-4"
                @click="emit('focusStep', m.step!)"
              >
                Try it in step {{ m.step + 1 }} <ArrowRight class="size-3.5" />
              </button>
            </div>
          </UiMessageContent>
        </UiMessage>

        <UiMessage v-if="thinking">
          <UiMessageContent>
            <p class="text-muted-foreground flex items-center gap-2 text-[15px]"><UiSpinner class="size-4" /> <span class="shimmer">Thinking…</span></p>
          </UiMessageContent>
        </UiMessage>
      </UiMessageGroup>
    </div>

    <!-- Quick actions, right above the input -->
    <div class="flex flex-none flex-wrap gap-1.5 px-4 pb-2" role="group" aria-label="Quick actions">
      <button type="button" :class="quickClass" :disabled="thinking || !hasWork(s)" :title="hasWork(s) ? '' : 'Write a step first'" @click="quick('check')">
        <SearchCheck class="size-3.5" /> Check my step<span v-if="checkStep !== null" class="text-muted-foreground">&nbsp;{{ checkStep + 1 }}</span>
      </button>
      <button type="button" :class="quickClass" :disabled="thinking" @click="quick('start')"><Compass class="size-3.5" /> I don't know where to start</button>
      <button type="button" :class="quickClass" :disabled="thinking" @click="quick('notation')"><BookOpenText class="size-3.5" /> Explain this notation</button>
    </div>

    <!-- Composer -->
    <form class="flex-none space-y-2 px-4 pb-4" @submit.prevent="send(request)">
      <p v-if="notice" role="alert" class="bg-warning text-warning-foreground rounded-xl px-3.5 py-2 text-sm font-medium">{{ notice }}</p>
      <SampleInput label="message to the tutor" @fill="fillSample">
        <UiInputGroup class="bg-card rounded-2xl">
          <UiLabel for="tutor-input" class="sr-only">Message to the tutor</UiLabel>
          <UiInputGroupTextarea
            id="tutor-input"
            v-model="request"
            rows="2"
            class="max-h-40 min-h-[56px] text-[15px]"
            :placeholder="placeholder"
            @keydown.enter.exact.prevent="send(request)"
          />
          <UiInputGroupAddon align="block-end" class="justify-end">
            <UiInputGroupButton type="submit" variant="default" size="icon-sm" class="rounded-full" aria-label="Send to tutor" :disabled="thinking"><Send /></UiInputGroupButton>
          </UiInputGroupAddon>
        </UiInputGroup>
      </SampleInput>
      <!-- The wait after a hint: a visible countdown in place of the hint line -->
      <div v-if="cooldown > 0" class="bg-guidance text-guidance-foreground rounded-xl px-3 py-2" data-testid="hint-cooldown">
        <p class="flex items-center gap-1.5 text-xs font-semibold">
          <Timer class="size-3.5 shrink-0" />
          <span>Next hint in <span class="tabular-nums">{{ cooldownSeconds }}s</span>. Keep working meanwhile.</span>
        </p>
        <div class="mt-1.5 h-1 overflow-hidden rounded-full bg-current/15" aria-hidden="true">
          <div class="h-full rounded-full bg-current transition-[width] duration-300 ease-linear" :style="{ width: `${(1 - cooldown / cooldownTotal) * 100}%` }" />
        </div>
      </div>
      <p v-else class="text-muted-foreground flex items-center gap-1.5 px-1 text-xs font-medium"><Lightbulb class="size-3" /> {{ hintLine }}</p>
      <p class="sr-only" role="status" aria-live="polite">{{ readyNotice }}</p>
      <p class="text-muted-foreground flex items-center gap-1.5 px-1 text-xs font-medium">
        <Lock class="size-3" /> The tutor won't give full answers
      </p>
    </form>
  </div>
</template>
