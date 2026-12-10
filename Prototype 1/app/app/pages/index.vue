<script setup lang="ts">
import { ArrowRight } from "@lucide/vue";
import { studyTaskId } from "~/lib/study";
import { phasePath } from "~/lib/journey";

/** The user study's welcome screen: what the session involves and how to complete it. */
definePageMeta({ layout: "study" });
useHead({ title: "User study · Attempt First" });

const study = useStudy();
const app = useApp();
const taskId = computed(() => studyTaskId(study.state.value.variant));
const session = computed(() => app.session(taskId.value));
const confirmReset = ref(false);

function begin() {
  study.start();
  const s = session.value;
  navigateTo(s?.started ? phasePath(taskId.value, s.phase) : `/task/${taskId.value}`);
}
function newParticipant() {
  study.reset();
  confirmReset.value = false;
}

const steps = [
  { title: "Try it yourself first", text: "Write your solution step by step." },
  { title: "Ask for help if needed", text: "Chat with the tutor, or type “hint”." },
  { title: "Review, then finish", text: "Stuck? Use “End the study” in the ⋮ menu." },
  { title: "Send your data", text: "Copy it from the last screen to whoever invited you, then fill in the Google Form." },
];
</script>

<template>
  <div>
    <Reveal as="p" :y="6" class="text-xs font-medium tracking-[0.18em] text-neutral-400 uppercase">User study · Attempt First</Reveal>
    <Reveal as="h1" :delay="0.05" class="mt-5 text-[2.5rem] leading-[1.08] font-semibold text-balance text-neutral-950 sm:text-5xl">Welcome, and thank you for taking part.</Reveal>
    <Reveal as="p" :delay="0.1" class="mt-6 text-lg leading-relaxed text-neutral-600">
      Solve one maths problem with an AI tutor that helps but won't give the answer. About 20 minutes. We're testing the app, not you.
    </Reveal>

    <Reveal :delay="0.16" as="section" aria-labelledby="how" class="mt-14">
      <h2 id="how" class="text-sm font-semibold text-neutral-950">How it works</h2>
      <ol class="mt-5 border-t border-neutral-200">
        <li v-for="(st, i) in steps" :key="st.title" class="grid grid-cols-[2rem_minmax(0,1fr)] gap-x-3 border-b border-neutral-200 py-4">
          <span class="pt-px text-sm text-neutral-400 tabular-nums">{{ String(i + 1).padStart(2, "0") }}</span>
          <span>
            <span class="block text-[15px] font-medium text-neutral-950">{{ st.title }}</span>
            <span class="mt-1 block text-[15px] leading-relaxed text-neutral-500">{{ st.text }}</span>
          </span>
        </li>
      </ol>
    </Reveal>

    <Reveal :delay="0.22" as="section" aria-labelledby="notes" class="mt-10 space-y-3 text-[15px] leading-relaxed text-neutral-500">
      <h2 id="notes" class="sr-only">Before you start</h2>
      <p>Please stay in this tab and don't use other AI tools. Your interactions are recorded in this browser only; nothing is uploaded.</p>
    </Reveal>

    <Reveal :delay="0.28" class="mt-12 flex flex-wrap items-center gap-x-6 gap-y-4">
      <button
        type="button"
        class="inline-flex h-12 items-center gap-2 rounded-full bg-neutral-950 px-7 text-[15px] font-medium text-white transition hover:bg-neutral-800 active:scale-[0.98]"
        @click="begin"
      >
        {{ study.started.value ? "Continue the study" : "Start the study" }} <ArrowRight class="size-4" />
      </button>
      <template v-if="study.started.value">
        <button v-if="!confirmReset" type="button" class="text-sm text-neutral-400 underline-offset-4 hover:text-neutral-700 hover:underline" @click="confirmReset = true">
          Start over for a new participant
        </button>
        <span v-else class="flex items-center gap-3 text-sm text-neutral-500">
          This deletes everything recorded so far.
          <button type="button" class="font-medium text-red-600 underline underline-offset-4" @click="newParticipant">Delete and start over</button>
          <button type="button" class="underline underline-offset-4" @click="confirmReset = false">Cancel</button>
        </span>
      </template>
    </Reveal>
  </div>
</template>
