<script setup lang="ts">
import { ArrowRight, ArrowUp, History, Lightbulb, Lock, MessageCircle, NotebookPen, PanelRightClose } from "@lucide/vue";
import { useMediaQuery } from "@vueuse/core";
import { animate } from "motion-v";
import type { TaskContent } from "~/data/types";
import {
  answerQuestion,
  answerRequest,
  contributionEntries,
  deliverHint,
  displayOrigin,
  hasPendingQuestion,
  hasWork,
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
const { tab: activeTab, open: panelOpen } = useTutorPanel();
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

/** Why the Hint action is off, if it is. How many hints are left is in the header chip. */
const hintBlocked = computed(() =>
  s.value.budget === 0 ? "You chose to work without hints" : remainingHints(s.value) === 0 ? "No hints left" : "",
);

const request = computed({
  get: () => s.value.tutorDraft,
  set: (v) => (s.value.tutorDraft = v),
});
const placeholder = computed(() =>
  pending.value ? `Answer to unlock hint ${s.value.revealedHints.length + 1}…` : "Ask the tutor…",
);

function toBottom() {
  nextTick(() => scroller.value?.scrollTo({ top: scroller.value.scrollHeight, behavior: "smooth" }));
}
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/*
 * Sending works like Messages: the bubble leaves from where the text sat in the chat bar and glides into its
 * place, while the conversation above moves up by the same spring. A copy of the bubble flies above everything
 * (so the chat's scroll area can't clip it) and hands over to the real one when it lands.
 */
const reduceMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
const chatList = ref<HTMLElement>();
const flying = ref<number | null>(null);
const spring = { type: "spring", stiffness: 380, damping: 34, mass: 0.9 } as const;
// Messages that were already there when the panel opened don't animate in
const firstNew = ref(Number.POSITIVE_INFINITY);
onMounted(() => (firstNew.value = s.value.chat.length));
// The typing dots wait until the sent bubble has landed
const typing = ref(false);
let typingTimer: ReturnType<typeof setTimeout> | undefined;
watch(thinking, (on) => {
  clearTimeout(typingTimer);
  if (on) typingTimer = setTimeout(() => (typing.value = true), 420);
  else typing.value = false;
});

/** The bubble leaves from the right of the chat bar, just before the send button, wherever the text sat. */
function composerOrigin() {
  const el = document.getElementById("tutor-input");
  const bar = el?.closest<HTMLElement>('[data-slot="input-group"]');
  if (!el || !bar) return null;
  const r = bar.getBoundingClientRect();
  return { right: r.right - 44, top: el.getBoundingClientRect().top };
}

async function flyIn(index: number, origin: { right: number; top: number } | null, oldTop: number) {
  await nextTick();
  const sc = scroller.value;
  if (!sc) return;
  sc.scrollTop = sc.scrollHeight;
  const shift = sc.scrollTop - oldTop;
  const bubble = sc.querySelector<HTMLElement>(`[data-chat-index="${index}"] [data-slot="bubble"]`);
  const content = bubble?.querySelector<HTMLElement>('[data-slot="bubble-content"]');
  if (!origin || !bubble || !content || reduceMotion.value) return;

  const end = bubble.getBoundingClientRect();
  const clone = bubble.cloneNode(true) as HTMLElement;
  Object.assign(clone.style, {
    position: "fixed",
    left: `${end.left}px`,
    top: `${end.top}px`,
    width: `${end.width}px`,
    maxWidth: "none",
    margin: "0",
    zIndex: "60",
    pointerEvents: "none",
    transformOrigin: "100% 100%",
  });
  clone.setAttribute("aria-hidden", "true");
  document.body.appendChild(clone);
  flying.value = index;
  if (shift > 0 && chatList.value) animate(chatList.value, { y: [shift, 0] }, spring);
  try {
    await animate(
      clone,
      { x: [origin.right - end.right, 0], y: [origin.top - end.top, 0], scale: [0.9, 1] },
      spring,
    );
  } finally {
    clone.remove();
    if (flying.value === index) flying.value = null;
  }
}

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
  const origin = composerOrigin();
  const oldTop = scroller.value?.scrollTop ?? 0;
  request.value = "";
  const about = opts.about ?? null;
  const past = ai.history(s.value);
  youSay(s.value, typed, about);
  thinking.value = true;
  // The reply waits for the sent bubble to land, however fast it comes back
  const landing = flyIn(s.value.chat.length - 1, origin, oldTop).catch(() => undefined);

  try {
    if (!opts.mode && isHintRequest(typed)) {
      const n = requestHint(s.value, props.content);
      if (n) {
        const r = await ai.hint(s.value, n, past);
        await landing;
        if (r.error !== undefined) failed(typed, false, r.error);
        else deliverHint(s.value, props.content, n, r.data.text);
      } else await Promise.all([wait(400), landing]);
    } else if (!opts.mode && pending.value && !answerRequest.test(typed) && !isQuestion(typed)) {
      // Answering the unlock question is local: any non-empty answer counts, nothing is marked.
      // A question goes to the tutor instead, and the unlock question stays open.
      await Promise.all([wait(500), landing]);
      answerQuestion(s.value, props.content, typed);
    } else {
      const mode = opts.mode ?? "chat";
      const res = await ai.tutor(s.value, mode, typed, about, past);
      await landing;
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

function quick(mode: "check" | "start") {
  if (mode === "check") {
    const n = checkStep.value;
    if (n === null) {
      notice.value = "Write a step first, then the tutor can check it.";
      return;
    }
    return send(`Check my step ${n + 1}.`, { about: n, mode });
  }
  return send("I don't know where to start.", { mode });
}
/** Asks for the next hint, exactly as typing "hint" would. */
function askHint() {
  if (hintBlocked.value) {
    notice.value = `${hintBlocked.value}.`;
    return;
  }
  return send("Hint, please.");
}

function selectTab(next: SidebarTab) {
  activeTab.value = next;
}

const dot = (o: string) =>
  o === "you" ? "bg-forest" : o === "revised" ? "bg-sun-deep" : o === "prompted" ? "bg-iris" : o === "supplied" ? "bg-coral" : o === "mixed" ? "bg-sun-deep" : "bg-muted-foreground";
const quickClass =
  "bg-muted hover:bg-secondary-hover inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold whitespace-nowrap transition-colors disabled:opacity-45";
</script>

<template>
  <div class="flex h-full min-h-0 flex-col">
    <!-- 3-tab switcher: Tutor, Timeline, Notes -->
    <div class="border-border flex flex-none items-center gap-2 border-b px-4 py-3" :class="sheet ? 'pr-12' : ''">
      <div class="bg-muted grid flex-1 grid-cols-3 gap-1 rounded-full p-1" role="tablist" aria-label="Sidebar sections">
        <button
          id="tab-tutor"
          type="button"
          role="tab"
          :aria-selected="activeTab === 'tutor'"
          aria-controls="panel-tutor"
          class="flex h-8 items-center justify-center gap-1.5 rounded-full text-xs font-semibold transition-all"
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
          class="flex h-8 items-center justify-center gap-1.5 rounded-full text-xs font-semibold transition-all"
          :class="activeTab === 'timeline' ? 'bg-card text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'"
          @click="selectTab('timeline')"
        >
          <History class="size-3.5 shrink-0" />
          <span>Timeline</span>
          <span
            v-if="entries.length"
            class="bg-foreground/8 text-foreground/75 rounded-full px-1.5 text-[10px] leading-4 font-bold tabular-nums"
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
          class="flex h-8 items-center justify-center gap-1.5 rounded-full text-xs font-semibold transition-all"
          :class="activeTab === 'notes' ? 'bg-card text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'"
          @click="selectTab('notes')"
        >
          <NotebookPen class="size-3.5 shrink-0" />
          <span>Notes</span>
          <span v-if="hasNotes" class="bg-forest size-1.5 rounded-full" aria-hidden="true" />
        </button>
      </div>
      <UiTooltip v-if="!sheet">
        <UiTooltipTrigger as-child>
          <UiButton variant="ghost" size="icon-sm" class="text-muted-foreground hover:text-foreground shrink-0" aria-label="Hide sidebar" @click="panelOpen = false"><PanelRightClose /></UiButton>
        </UiTooltipTrigger>
        <UiTooltipContent>Hide sidebar</UiTooltipContent>
      </UiTooltip>
    </div>

    <!-- TAB 1: TUTOR -->
    <div
      v-show="activeTab === 'tutor'"
      id="panel-tutor"
      role="tabpanel"
      aria-labelledby="tab-tutor"
      class="flex min-h-0 flex-1 flex-col"
    >
      <div ref="scroller" class="min-h-0 flex-1 overflow-y-auto px-5 py-5" aria-live="polite" aria-label="Chat with the tutor">
        <div v-if="!s.chat.length" class="bg-muted rounded-2xl p-4">
          <p class="text-foreground text-sm font-semibold">Stuck? Ask the tutor.</p>
          <p class="text-muted-foreground mt-1 text-[13.5px] leading-relaxed">
            Say what you tried or ask about a step. The tutor answers with a question, never the full answer.
          </p>
        </div>

        <div ref="chatList">
        <UiMessageGroup class="gap-5">
          <UiMessage
            v-for="(m, i) in s.chat"
            :key="i"
            :data-chat-index="i"
            :align="m.role === 'you' ? 'end' : 'start'"
            :class="[flying === i ? 'opacity-0' : '', m.role === 'tutor' && i >= firstNew ? 'msg-in' : '']"
          >
            <UiMessageContent>
              <!-- The student's messages are dark bubbles on the right; the tutor's are soft gray on the left -->
              <UiBubble v-if="m.role === 'you'" variant="default" align="end">
                <UiBubbleContent class="rounded-2xl rounded-br-md px-4 py-2.5 text-[14.5px]">{{ m.text }}</UiBubbleContent>
              </UiBubble>
              <div v-else class="bg-muted max-w-[92%] space-y-1 rounded-2xl rounded-bl-md px-4 py-3 text-[14.5px] leading-relaxed">
                <p v-if="m.kind === 'hint'" class="text-muted-foreground flex items-center gap-1.5 text-xs font-semibold"><Lightbulb class="size-3.5" /> Hint {{ m.hint }}</p>
                <p v-if="m.locked" class="text-muted-foreground flex items-center gap-1.5 text-xs font-semibold"><Lock class="size-3" /> Full answer withheld</p>
                <RichText :text="m.text" />
                <button
                  v-if="m.step != null"
                  type="button"
                  class="bg-card hover:bg-secondary-hover mt-2 flex h-7 items-center gap-1 rounded-full px-3 text-xs font-semibold shadow-xs transition-colors"
                  @click="emit('focusStep', m.step!)"
                >
                  Try it in step {{ m.step + 1 }} <ArrowRight class="size-3.5" />
                </button>
              </div>
            </UiMessageContent>
          </UiMessage>

          <UiMessage v-if="typing" class="msg-in">
            <UiMessageContent>
              <p class="bg-muted flex h-9 w-fit items-center gap-1 rounded-2xl rounded-bl-md px-4" role="status" aria-label="The tutor is thinking">
                <span v-for="d in 3" :key="d" class="typing-dot bg-muted-foreground/70 size-1.5 rounded-full" :style="{ animationDelay: `${(d - 1) * 160}ms` }" />
              </p>
            </UiMessageContent>
          </UiMessage>
        </UiMessageGroup>
        </div>
      </div>

      <!-- Quick actions, right above the composer -->
      <div class="flex flex-none flex-wrap gap-1.5 px-4 pt-3 pb-2.5" role="group" aria-label="Quick actions">
        <button type="button" :class="quickClass" :disabled="thinking || !hasWork(s)" :title="hasWork(s) ? '' : 'Write a step first'" @click="quick('check')">
          Check step<span v-if="checkStep !== null">&nbsp;{{ checkStep + 1 }}</span>
        </button>
        <button type="button" :class="quickClass" :disabled="thinking" @click="quick('start')">Where do I start?</button>
        <button type="button" :class="quickClass" :disabled="thinking || !!hintBlocked" :title="hintBlocked" @click="askHint"><Lightbulb class="size-3.5" /> Hint</button>
      </div>

      <!-- Composer -->
      <form class="flex-none space-y-2 px-4 pb-4" @submit.prevent="send(request)">
        <p v-if="notice" role="alert" class="bg-warning text-warning-foreground rounded-xl px-3 py-2 text-xs font-medium">{{ notice }}</p>
        <UiInputGroup class="bg-card rounded-xl">
          <UiLabel for="tutor-input" class="sr-only">Message to the tutor</UiLabel>
          <UiInputGroupTextarea
            id="tutor-input"
            v-model="request"
            rows="1"
            class="max-h-32 min-h-10 px-3 py-2.5 text-sm leading-5"
            :placeholder="placeholder"
            @keydown.enter.exact.prevent="send(request)"
          />
          <UiInputGroupAddon align="inline-end" class="self-end pb-1.5">
            <UiInputGroupButton
              type="submit"
              variant="default"
              size="icon-xs"
              class="size-7 rounded-full transition-opacity"
              :class="request.trim() ? '' : 'opacity-40'"
              aria-label="Send to tutor"
              :disabled="thinking"
            ><ArrowUp class="size-4" /></UiInputGroupButton>
          </UiInputGroupAddon>
        </UiInputGroup>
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
      <div class="flex-none px-5 pt-5 pb-1">
        <p class="font-display text-base font-bold">Who thought it?</p>
        <p class="text-muted-foreground mt-0.5 text-[13px] leading-relaxed">
          Each step you write, hint you unlock and question the tutor asks.
        </p>
      </div>

      <div class="min-h-0 flex-1 overflow-y-auto px-5 py-4">
        <div v-if="!entries.length" class="bg-muted rounded-2xl p-4">
          <p class="text-foreground text-sm font-semibold">Nothing yet</p>
          <p class="text-muted-foreground mt-1 text-[13.5px] leading-relaxed">
            Write a step in your attempt and it shows up here.
          </p>
        </div>

        <ol v-else>
          <li v-for="(c, i) in entries" :key="c.id" class="grid grid-cols-[14px_minmax(0,1fr)] gap-x-3">
            <div class="flex flex-col items-center pt-1.5">
              <span class="size-2.5 rounded-full" :class="dot(displayOrigin(c, s.flags))" />
              <span v-if="i < entries.length - 1" class="bg-foreground/12 mt-1 w-px flex-1" aria-hidden="true" />
            </div>
            <div class="min-w-0 pb-5">
              <div class="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                <button
                  v-if="c.step !== null"
                  type="button"
                  class="text-left text-sm font-semibold underline-offset-4 hover:underline"
                  @click="emit('focusStep', c.step!)"
                >
                  {{ c.title }}
                </button>
                <span v-else class="text-sm font-semibold">{{ c.title }}</span>
                <span class="text-muted-foreground text-xs font-medium">{{ originLabels[displayOrigin(c, s.flags)] }}</span>
              </div>
              <div class="text-muted-foreground mt-1 line-clamp-2 text-[13px] leading-5"><RichText :text="c.evidence" /></div>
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
      <div class="flex-none px-5 pt-5 pb-1">
        <p class="font-display text-base font-bold">Notes</p>
        <p class="text-muted-foreground mt-0.5 text-[13px] leading-relaxed">Private. Never reviewed or sent to the tutor.</p>
      </div>

      <div class="flex min-h-0 flex-1 flex-col px-5 pt-3 pb-5">
        <UiLabel for="sidebar-notes" class="sr-only">Personal notes, not reviewed</UiLabel>
        <textarea
          id="sidebar-notes"
          v-model="s.notes"
          class="bg-card border-border focus-visible:border-ring focus-visible:ring-ring/20 placeholder:text-muted-foreground/70 min-h-0 w-full flex-1 resize-none rounded-2xl border p-4 text-sm leading-relaxed outline-none focus-visible:ring-3"
          placeholder="Rough calculations, edge cases, reminders. Put math between $ signs to preview it."
        />

        <div v-if="notesHasMath" class="bg-muted mt-3 max-h-40 overflow-y-auto rounded-2xl p-4">
          <p class="text-muted-foreground mb-1 text-xs font-semibold">Preview</p>
          <div class="text-sm leading-relaxed"><RichText :text="s.notes" /></div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* The tutor's reply grows in from its corner, like an incoming message */
.msg-in {
  animation: msg-in 380ms cubic-bezier(0.2, 0.9, 0.3, 1.15) both;
  transform-origin: bottom left;
}
@keyframes msg-in {
  from {
    opacity: 0;
    transform: scale(0.85) translateY(6px);
  }
}
.typing-dot {
  animation: typing 1.1s ease-in-out infinite;
}
@keyframes typing {
  0%,
  60%,
  100% {
    opacity: 0.35;
    transform: translateY(0);
  }
  30% {
    opacity: 1;
    transform: translateY(-3px);
  }
}
@media (prefers-reduced-motion: reduce) {
  .msg-in,
  .typing-dot {
    animation: none;
  }
}
</style>
