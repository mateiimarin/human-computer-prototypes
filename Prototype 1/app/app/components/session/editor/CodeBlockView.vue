<script setup lang="ts">
import { Check, Copy } from "@lucide/vue";
import { NodeViewContent, nodeViewProps, NodeViewWrapper } from "@tiptap/vue-3";

const props = defineProps(nodeViewProps);

const languages = [
  { value: "python", label: "Python" },
  { value: "pseudocode", label: "Pseudocode" },
  { value: "javascript", label: "JavaScript" },
  { value: "typescript", label: "TypeScript" },
  { value: "cpp", label: "C++" },
  { value: "java", label: "Java" },
  { value: "text", label: "Plain text" },
];

const copied = ref(false);

const selectedLang = computed({
  get: () => String(props.node.attrs.language || "python"),
  set: (value: string) => props.updateAttributes({ language: value }),
});

async function copyCode() {
  try {
    await navigator.clipboard.writeText(props.node.textContent);
    copied.value = true;
    setTimeout(() => (copied.value = false), 1500);
  } catch {
    // clipboard unavailable
  }
}
</script>

<template>
  <NodeViewWrapper class="bg-foreground/[0.04] border-border/70 my-3 overflow-hidden rounded-xl border">
    <div
      class="border-border/60 flex items-center justify-between gap-2 border-b px-3 py-1.5 select-none"
      contenteditable="false"
    >
      <select
        v-model="selectedLang"
        aria-label="Code block language"
        class="text-muted-foreground hover:text-foreground cursor-pointer bg-transparent font-mono text-[11.5px] font-medium outline-none"
      >
        <option v-for="lang in languages" :key="lang.value" :value="lang.value">{{ lang.label }}</option>
      </select>
      <button
        type="button"
        class="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium transition-colors"
        @click="copyCode"
      >
        <Check v-if="copied" class="text-forest size-3" />
        <Copy v-else class="size-3" />
        {{ copied ? "Copied" : "Copy" }}
      </button>
    </div>
    <pre class="overflow-x-auto px-4 py-3 font-mono text-[13.5px] leading-relaxed"><NodeViewContent as="code" class="block min-h-[1.5em]" /></pre>
  </NodeViewWrapper>
</template>
