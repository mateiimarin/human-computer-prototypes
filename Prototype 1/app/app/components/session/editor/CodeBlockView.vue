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
  <NodeViewWrapper class="code-sheet bg-muted border-border my-4 overflow-hidden rounded-xl border">
    <div class="flex items-center justify-between gap-2 py-1 pr-1.5 pl-1 select-none" contenteditable="false">
      <!-- shadcn Select instead of the browser's native picker -->
      <UiSelect v-model="selectedLang">
        <UiSelectTrigger
          size="sm"
          aria-label="Code block language"
          class="text-muted-foreground hover:text-foreground h-7 gap-1 border-0 bg-transparent px-2 text-xs font-semibold shadow-none hover:bg-foreground/6 data-[state=open]:bg-foreground/6"
        >
          <UiSelectValue />
        </UiSelectTrigger>
        <UiSelectContent align="start" class="min-w-40 rounded-xl p-1">
          <UiSelectItem v-for="lang in languages" :key="lang.value" :value="lang.value" class="rounded-lg text-[13px]">{{ lang.label }}</UiSelectItem>
        </UiSelectContent>
      </UiSelect>
      <UiButton variant="ghost" size="xs" class="text-muted-foreground hover:text-foreground h-7 rounded-lg font-semibold" @click="copyCode">
        <Check v-if="copied" class="text-forest" />
        <Copy v-else />
        {{ copied ? "Copied" : "Copy" }}
      </UiButton>
    </div>
    <pre class="border-border bg-card overflow-x-auto border-t px-4 py-3.5 font-mono text-[13.5px] leading-relaxed"><NodeViewContent as="code" class="block min-h-[1.5em]" /></pre>
  </NodeViewWrapper>
</template>
