<script setup lang="ts">
import { ArrowRight, BookOpenText, Compass, History, Lightbulb, Lock, MessageCircle, NotebookPen, SearchCheck, Send } from "@lucide/vue";
import type { TaskContent } from "~/data/types";
import {
  answerQuestion,
  answerRequest,
  contributionEntries,
  deliverHint,
  displayOrigin,
  hasPendingQuestion,
  hasWork,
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
import type { SidebarTab } from "~/composables/useTutorPanel";

/**
 * Workspace sidebar with three dedicated tabs:
 * - Tutor: full-height chat, quick actions, and gated hints
 * - Timeline: live "Who thought it?" contribution log linked to attempt steps
 * - Notes: private scratchpad (not reviewed or shared with the AI)
 */
const props = defineProps<{ content: TaskContent; sheet?: boolean }>();
const emit = defineEmits<{ focusStep: [step: number] }>();

const s = useSession();
const ai = useAi();
const { tab: activeTab } = useTutorPanel();
const notice = ref("");
const thinking = ref(false);
const scroller = ref<HTMLElement>();
const entries = computed(() => contributionEntries(s.value, props.content));
const pending = computed(() => hasPendingQuestion(s.value));
const hasNotes = computed(() => !!s.value.notes.trim());
const notesHasMath = computed(() => /\$[^$\n]+\$/.test(s.value.notes));

/** The step "Check my step" checks: the one last worked in, else the last one written. */
const checkStep = computed(() => {
  const a = s.value.activeStep;
  if (a !== null && s.value.blocks[a]?.trim()) return a;
  const last = s.value.blocks.map((b) => !!b.trim()).lastIndexOf(true);
  return last === -1 ? null : last;
});

/** Replaces the hint button: one line on how to get a hint and how many are left. */
const hintLine = computed(() => {
  if (s.value.budget === 0) return "Hints are off. The tutor won't give full answers.";
  const left = remainingHints(s.value);
  if (left === 0) return "No hints left. The tutor won't give full answers.";
  return `Type “hint” for a hint · ${left} of ${hintsLabel(s.value.budget)} left`;
});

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

watch(activeTab, (next) => {
  if (next === "tutor") toBottom();
});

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

function selectTab(next: SidebarTab) {
  activeTab.value = next;
}

const dot = (o: string) =>
  o === "you" ? "bg-forest" : o === "revised" ? "bg-sun-deep" : o === "prompted" ? "bg-iris" : o === "supplied" ? "bg-coral" : o === "mixed" ? "bg-sun-deep" : "bg-muted-foreground";
const quickClass =
  "bg-background/70 hover:bg-muted border-border/80 inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors disabled:opacity-45";
</script>

<template>
  <div class="flex h-full min-h-0 flex-col">
    <!-- 3-tab switcher: Tutor, Timeline, Notes -->
    <div class="border-border/75 flex-none border-b px-3.5 py-2.5" :class="sheet ? 'pr-12' : ''">
      <div class="bg-muted/80 grid grid-cols-3 gap-1 rounded-xl p-1" role="tablist" aria-label="Sidebar sections">
        <button
          id="tab-tutor"
          type="button"
          role="tab"
          :aria-selected="activeTab === 'tutor'"
          aria-controls="panel-tutor"
          class="flex h-8 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-all"
          :class="activeTab === 'tutor' ? 'bg-card text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'"
          @click="selectTab('tutor')"
        >
          <MessageCircle class="size-3.5 shrink-0" />
          <span>Tutor</span>
        </button>

        <button
          id="tab-timeline"
          type="button"
          role="tab"
          :aria-selected="activeTab === 'timeline'"
          aria-controls="panel-timeline"
          class="flex h-8 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-all"
          :class="activeTab === 'timeline' ? 'bg-card text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'"
          @click="selectTab('timeline')"
        >
          <History class="size-3.5 shrink-0" />
          <span>Timeline</span>
          <span
            v-if="entries.length"
            class="bg-foreground/8 text-foreground/80 rounded-full px-1.5 py-0.25 text-[10px] font-bold tabular-nums"
          >
            {{ entries.length }}
          </span>
        </button>

        <button
          id="tab-notes"
          type="button"
          role="tab"
          :aria-selected="activeTab === 'notes'"
          aria-controls="panel-notes"
          class="flex h-8 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-all"
          :class="activeTab === 'notes' ? 'bg-card text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'"
          @click="selectTab('notes')"
        >
          <NotebookPen class="size-3.5 shrink-0" />
          <span>Notes</span>
          <span v-if="hasNotes" class="bg-forest size-1.5 rounded-full" aria-hidden="true" />
        </button>
      </div>
    </div>

    <!-- TAB 1: TUTOR -->
    <div
      v-show="activeTab === 'tutor'"
      id="panel-tutor"
      role="tabpanel"
      aria-labelledby="tab-tutor"
      class="flex min-h-0 flex-1 flex-col"
    >
      <div ref="scroller" class="min-h-0 flex-1 overflow-y-auto px-4 pt-4 pb-4" aria-live="polite" aria-label="Chat with the tutor">
        <div v-if="!s.chat.length" class="border-border/70 bg-muted/35 rounded-xl border border-dashed p-4">
          <p class="text-foreground text-sm font-semibold">Ask when you're stuck</p>
          <p class="text-muted-foreground mt-1 text-[13.5px] leading-relaxed">
            Tell the tutor what you tried or ask about a step. It responds with guiding questions, never full answers.
          </p>
        </div>

        <UiMessageGroup class="gap-4">
          <UiMessage v-for="(m, i) in s.chat" :key="i" :align="m.role === 'you' ? 'end' : 'start'">
            <UiMessageContent>
              <!-- Only the student's own messages sit in a bubble; the tutor writes plain text -->
              <UiBubble v-if="m.role === 'you'" variant="default" align="end">
                <UiBubbleContent>{{ m.text }}</UiBubbleContent>
              </UiBubble>
              <div v-else class="space-y-1 text-[14.5px] leading-relaxed">
                <p v-if="m.kind === 'hint'" class="flex items-center gap-1.5 text-xs font-bold tracking-wide uppercase"><Lightbulb class="size-3.5" /> Hint {{ m.hint }}</p>
                <p v-if="m.locked" class="text-muted-foreground flex items-center gap-1.5 text-xs font-semibold"><Lock class="size-3" /> Full answer withheld</p>
                <RichText :text="m.text" />
                <button
                  v-if="m.step != null"
                  type="button"
                  class="text-foreground mt-1 flex items-center gap-1 text-xs font-semibold underline underline-offset-4"
                  @click="emit('focusStep', m.step!)"
                >
                  Try it in step {{ m.step + 1 }} <ArrowRight class="size-3.5" />
                </button>
              </div>
            </UiMessageContent>
          </UiMessage>

          <UiMessage v-if="thinking">
            <UiMessageContent>
              <p class="text-muted-foreground flex items-center gap-2 text-sm"><UiSpinner class="size-4" /> <span class="shimmer">Thinking…</span></p>
            </UiMessageContent>
          </UiMessage>
        </UiMessageGroup>
      </div>

      <!-- Quick actions, right above the composer -->
      <div class="border-border/60 flex flex-none flex-wrap gap-1.5 border-t px-4 pt-3 pb-2" role="group" aria-label="Quick actions">
        <button type="button" :class="quickClass" :disabled="thinking || !hasWork(s)" :title="hasWork(s) ? '' : 'Write a step first'" @click="quick('check')">
          <SearchCheck class="size-3.5" /> Check my step<span v-if="checkStep !== null" class="text-muted-foreground">&nbsp;{{ checkStep + 1 }}</span>
        </button>
        <button type="button" :class="quickClass" :disabled="thinking" @click="quick('start')"><Compass class="size-3.5" /> Where do I start?</button>
        <button type="button" :class="quickClass" :disabled="thinking" @click="quick('notation')"><BookOpenText class="size-3.5" /> Explain notation</button>
      </div>

      <!-- Composer -->
      <form class="flex-none space-y-2 px-4 pb-3.5" @submit.prevent="send(request)">
        <p v-if="notice" role="alert" class="bg-warning text-warning-foreground rounded-xl px-3 py-2 text-xs font-medium">{{ notice }}</p>
        <UiInputGroup class="bg-background/60 rounded-xl">
          <UiLabel for="tutor-input" class="sr-only">Message to the tutor</UiLabel>
          <UiInputGroupTextarea
            id="tutor-input"
            v-model="request"
            rows="2"
            class="max-h-36 min-h-[52px] text-sm"
            :placeholder="placeholder"
            @keydown.enter.exact.prevent="send(request)"
          />
          <UiInputGroupAddon align="block-end" class="justify-end">
            <UiInputGroupButton type="submit" variant="default" size="icon-sm" class="rounded-full" aria-label="Send to tutor" :disabled="thinking"><Send /></UiInputGroupButton>
          </UiInputGroupAddon>
        </UiInputGroup>
        <p class="text-muted-foreground flex items-center gap-1.5 px-0.5 text-[11.5px] font-medium"><Lightbulb class="size-3 shrink-0" /> {{ hintLine }}</p>
      </form>
    </div>

    <!-- TAB 2: TIMELINE ("Who thought it?") -->
    <div
      v-show="activeTab === 'timeline'"
      id="panel-timeline"
      role="tabpanel"
      aria-labelledby="tab-timeline"
      class="flex min-h-0 flex-1 flex-col"
    >
      <div class="border-border/60 flex-none border-b px-4 py-3">
        <p class="text-foreground text-xs font-bold">Who thought it?</p>
        <p class="text-muted-foreground mt-0.5 text-xs leading-relaxed">
          Every step you write, hint you unlock, and tutor question along the way.
        </p>
      </div>

      <div class="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        <div v-if="!entries.length" class="border-border/70 bg-muted/35 rounded-xl border border-dashed p-4">
          <p class="text-foreground text-sm font-semibold">Nothing recorded yet</p>
          <p class="text-muted-foreground mt-1 text-[13.5px] leading-relaxed">
            Start writing in your solution sheet and your steps, hints, and tutor questions will build a timeline here.
          </p>
        </div>

        <ol v-else>
          <li v-for="(c, i) in entries" :key="c.id" class="grid grid-cols-[14px_minmax(0,1fr)] gap-x-3">
            <div class="flex flex-col items-center pt-1.5">
              <span class="size-2.5 rounded-full" :class="dot(displayOrigin(c, s.flags))" />
              <span v-if="i < entries.length - 1" class="bg-foreground/12 mt-1 w-px flex-1" aria-hidden="true" />
            </div>
            <div class="min-w-0 pb-4">
              <div class="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                <button
                  v-if="c.step !== null"
                  type="button"
                  class="font-display text-left text-sm font-bold underline-offset-4 hover:underline"
                  @click="emit('focusStep', c.step!)"
                >
                  {{ c.title }}
                </button>
                <span v-else class="font-display text-sm font-bold">{{ c.title }}</span>
                <span class="text-muted-foreground text-[11px] font-semibold">{{ originLabels[displayOrigin(c, s.flags)] }}</span>
              </div>
              <div class="text-muted-foreground mt-0.5 line-clamp-2 text-[13px] leading-5"><RichText :text="c.evidence" /></div>
            </div>
          </li>
        </ol>
      </div>
    </div>

    <!-- TAB 3: NOTES -->
    <div
      v-show="activeTab === 'notes'"
      id="panel-notes"
      role="tabpanel"
      aria-labelledby="tab-notes"
      class="flex min-h-0 flex-1 flex-col"
    >
      <div class="border-border/60 flex flex-none items-center justify-between gap-2 border-b px-4 py-3">
        <div>
          <p class="text-foreground text-xs font-bold">Scratchpad</p>
          <p class="text-muted-foreground mt-0.5 text-xs">Private working notes — never reviewed or shared.</p>
        </div>
      </div>

      <div class="flex min-h-0 flex-1 flex-col p-4">
        <UiLabel for="sidebar-notes" class="sr-only">Personal notes, not reviewed</UiLabel>
        <textarea
          id="sidebar-notes"
          v-model="s.notes"
          class="bg-background/50 border-border/80 focus-visible:border-ring focus-visible:ring-ring/25 placeholder:text-muted-foreground/70 min-h-0 w-full flex-1 resize-none rounded-xl border p-3.5 text-sm leading-relaxed outline-none focus-visible:ring-2"
          placeholder="Jot down rough calculations, edge cases, or reminders. Put math between $ signs to preview below…"
        />

        <div v-if="notesHasMath" class="border-border/70 bg-muted/40 mt-3 max-h-40 overflow-y-auto rounded-xl border p-3">
          <p class="text-muted-foreground mb-1 text-[10.5px] font-bold tracking-wider uppercase">Preview</p>
          <div class="text-sm leading-relaxed"><RichText :text="s.notes" /></div>
        </div>
      </div>
    </div>
  </div>
</template>
