<script setup lang="ts">
import { Check, Copy, Download, ExternalLink } from "@lucide/vue";
import { contentFor } from "~/data/content";
import { GOOGLE_FORM_URL, studyTaskId } from "~/lib/study";
import { buildReport } from "~/lib/studyReport";

/** The user study's end screen: thanks, and the interaction data to send to the facilitator. */
definePageMeta({ layout: "study" });
useHead({ title: "Thank you · Attempt First" });

const study = useStudy();
const app = useApp();
const taskId = computed(() => studyTaskId(study.state.value.variant));

const report = computed(() =>
  buildReport({
    study: study.state.value,
    session: app.session(taskId.value),
    content: contentFor(taskId.value),
    taskId: taskId.value,
    taskTitle: app.task(taskId.value)?.title,
    now: Date.now(),
    environment: {
      user_agent: navigator.userAgent,
      language: navigator.language,
      time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      viewport: `${window.innerWidth}x${window.innerHeight}`,
      screen: `${window.screen.width}x${window.screen.height}`,
      pixel_ratio: window.devicePixelRatio,
      touch: navigator.maxTouchPoints > 0,
    },
  }),
);
const json = computed(() => JSON.stringify(report.value, null, 2));
const fileName = computed(() => {
  const day = (report.value.ended_at ?? report.value.exported_at).slice(0, 10);
  return `attempt-first-study_${report.value.variant}_${study.state.value.code}_${day}.json`;
});

const copied = ref(false);
const downloaded = ref(false);
const copyFailed = ref(false);
const showData = ref(false);
const pre = ref<HTMLElement>();

async function copy() {
  copyFailed.value = false;
  try {
    await navigator.clipboard.writeText(json.value);
  } catch {
    // Older browsers or a denied permission: select the text so it can be copied by hand
    showData.value = true;
    copyFailed.value = true;
    await nextTick();
    if (pre.value) window.getSelection()?.selectAllChildren(pre.value);
    return;
  }
  copied.value = true;
  setTimeout(() => (copied.value = false), 2500);
}
function download() {
  const url = URL.createObjectURL(new Blob([json.value], { type: "application/json" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: fileName.value });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  downloaded.value = true;
}

const confirmReset = ref(false);
function newParticipant() {
  study.reset();
  navigateTo("/");
}
const button =
  "inline-flex h-12 items-center gap-2 rounded-full px-6 text-[15px] font-medium transition active:scale-[0.98] disabled:opacity-50";
</script>

<template>
  <div>
    <Reveal as="p" :y="6" class="text-xs font-medium tracking-[0.18em] text-neutral-400 uppercase">User study · Complete</Reveal>
    <Reveal as="h1" :delay="0.05" class="mt-5 text-[2.5rem] leading-[1.08] font-semibold text-balance text-neutral-950 sm:text-5xl">Thank you for taking part.</Reveal>
    <Reveal as="p" :delay="0.1" class="mt-6 text-lg leading-relaxed text-neutral-600">
      Two last things, and you're done.
    </Reveal>

    <Reveal :delay="0.16" as="section" aria-labelledby="send" class="mt-14 border-t border-neutral-200 pt-6">
      <div class="grid grid-cols-[2rem_minmax(0,1fr)] gap-x-3">
        <span class="pt-1 text-sm text-neutral-400 tabular-nums">01</span>
        <div>
          <h2 id="send" class="text-[17px] font-medium text-neutral-950">Send your data to the person who invited you</h2>
          <p class="mt-2 text-[15px] leading-relaxed text-neutral-500">
            It's a record of how you used the app: timings, hints, questions and what you wrote. It isn't stored anywhere else, so please copy it or
            download it and send it to them, for example by email or chat.
          </p>
          <div class="mt-6 flex flex-wrap gap-3">
            <button type="button" :class="[button, 'bg-neutral-950 text-white hover:bg-neutral-800']" @click="copy">
              <Check v-if="copied" class="size-4" /><Copy v-else class="size-4" /> {{ copied ? "Copied" : "Copy data" }}
            </button>
            <button type="button" :class="[button, 'border border-neutral-300 text-neutral-900 hover:border-neutral-900']" @click="download">
              <Check v-if="downloaded" class="size-4" /><Download v-else class="size-4" /> {{ downloaded ? "Downloaded" : "Download file" }}
            </button>
          </div>
          <p class="sr-only" role="status" aria-live="polite">{{ copied ? "The data is on your clipboard." : downloaded ? `Downloaded ${fileName}.` : "" }}</p>
          <p v-if="copyFailed" role="alert" class="mt-4 text-sm text-red-600">Your browser blocked copying. The data is selected below: press Ctrl+C (⌘C on a Mac).</p>
          <button type="button" class="mt-5 text-sm text-neutral-400 underline-offset-4 hover:text-neutral-700 hover:underline" :aria-expanded="showData" @click="showData = !showData">
            {{ showData ? "Hide the data" : "Show the data" }}
          </button>
          <pre
            v-if="showData"
            ref="pre"
            class="mt-3 max-h-80 overflow-auto rounded-xl border border-neutral-200 bg-neutral-50 p-4 font-mono text-xs leading-relaxed text-neutral-700"
            tabindex="0"
            aria-label="Your study data"
            >{{ json }}</pre
          >
        </div>
      </div>
    </Reveal>

    <Reveal :delay="0.22" as="section" aria-labelledby="form" class="mt-10 border-t border-neutral-200 pt-6">
      <div class="grid grid-cols-[2rem_minmax(0,1fr)] gap-x-3">
        <span class="pt-1 text-sm text-neutral-400 tabular-nums">02</span>
        <div>
          <h2 id="form" class="text-[17px] font-medium text-neutral-950">Fill in the questionnaire</h2>
          <p class="mt-2 text-[15px] leading-relaxed text-neutral-500">
            {{ GOOGLE_FORM_URL ? "A short Google Form about your experience." : "Use the Google Form link you were sent." }}
            When it asks for your participant code, enter:
          </p>
          <p class="mt-4 inline-flex items-center gap-3 rounded-xl border border-neutral-200 px-4 py-2.5">
            <span class="text-xs tracking-[0.14em] text-neutral-400 uppercase">Code</span>
            <span class="font-mono text-lg font-medium tracking-[0.2em] text-neutral-950" data-testid="study-code">{{ study.state.value.code }}</span>
          </p>
          <div v-if="GOOGLE_FORM_URL" class="mt-6">
            <a :href="GOOGLE_FORM_URL" target="_blank" rel="noopener" :class="[button, 'border border-neutral-300 text-neutral-900 hover:border-neutral-900']">
              Open the questionnaire <ExternalLink class="size-4" />
            </a>
          </div>
        </div>
      </div>
    </Reveal>

    <footer class="mt-20 border-t border-neutral-100 pt-5 text-xs text-neutral-400">
      <button v-if="!confirmReset" type="button" class="underline-offset-4 hover:text-neutral-700 hover:underline" @click="confirmReset = true">For the facilitator: reset for the next participant</button>
      <span v-else class="flex flex-wrap items-center gap-3">
        Make sure the data was sent first. This deletes it from this browser.
        <button type="button" class="font-medium text-red-600 underline underline-offset-4" @click="newParticipant">Delete and reset</button>
        <button type="button" class="underline underline-offset-4" @click="confirmReset = false">Cancel</button>
      </span>
    </footer>
  </div>
</template>
