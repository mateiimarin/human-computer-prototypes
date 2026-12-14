<script setup lang="ts">
import katex from "katex";
import { nodeViewProps, NodeViewWrapper } from "@tiptap/vue-3";

const props = defineProps(nodeViewProps);

const editing = ref(!String(props.node.attrs.latex ?? "").trim());
const draft = ref(String(props.node.attrs.latex ?? ""));
const inputRef = ref<HTMLInputElement | null>(null);

watch(
  () => props.node.attrs.latex,
  (val) => {
    const str = String(val ?? "");
    if (!editing.value) draft.value = str;
  },
);

const rendered = computed(() => {
  const src = (editing.value ? draft.value : String(props.node.attrs.latex ?? "")).trim();
  if (!src) return { ok: true, html: "" };
  try {
    return {
      ok: true,
      html: katex.renderToString(src, {
        displayMode: false,
        output: "htmlAndMathml",
        trust: false,
        strict: "ignore",
        throwOnError: true,
      }),
    };
  } catch {
    return { ok: false, html: src };
  }
});

function openEditor() {
  draft.value = String(props.node.attrs.latex ?? "");
  editing.value = true;
  nextTick(() => {
    inputRef.value?.focus();
    inputRef.value?.select();
  });
}

function commit(moveCursorAfter = false) {
  const cleaned = draft.value.trim();
  if (!cleaned) {
    props.deleteNode();
    props.editor.commands.focus();
    return;
  }
  props.updateAttributes({ latex: cleaned });
  editing.value = false;
  if (moveCursorAfter) {
    const pos = typeof props.getPos === "function" ? props.getPos() : undefined;
    if (typeof pos === "number") {
      props.editor.commands.setTextSelection(pos + props.node.nodeSize);
    }
    props.editor.commands.focus();
  }
}

function onKeydown(e: KeyboardEvent) {
  if (e.key === "Enter" || e.key === "Tab") {
    e.preventDefault();
    commit(true);
  } else if (e.key === "Escape") {
    e.preventDefault();
    if (!String(props.node.attrs.latex ?? "").trim()) {
      props.deleteNode();
    } else {
      draft.value = String(props.node.attrs.latex ?? "");
      editing.value = false;
    }
    props.editor.commands.focus();
  } else if (e.key === "Backspace" && !draft.value) {
    e.preventDefault();
    props.deleteNode();
    props.editor.commands.focus();
  }
}

onMounted(() => {
  if (editing.value) {
    nextTick(() => inputRef.value?.focus());
  }
});
</script>

<template>
  <NodeViewWrapper as="span" class="relative mx-0.5 inline-flex items-baseline align-baseline">
    <span
      v-if="!editing"
      role="button"
      tabindex="0"
      title="Click to edit math"
      class="hover:bg-guidance/70 inline-flex cursor-pointer items-baseline rounded-md px-1 py-0.5 transition-colors"
      :class="selected ? 'bg-guidance ring-ring/50 ring-2' : 'bg-foreground/[0.035]'"
      @click.stop="openEditor"
      @keydown.enter.prevent="openEditor"
    >
      <span v-if="rendered.ok && rendered.html" v-html="rendered.html" />
      <span v-else class="bg-danger-surface text-destructive rounded px-1 font-mono text-xs">${{ node.attrs.latex }}$</span>
    </span>

    <span
      v-else
      class="bg-card border-ring/60 inline-flex items-center gap-1 rounded-lg border px-1.5 py-0.5 shadow-sm"
      @click.stop
    >
      <span class="text-muted-foreground font-mono text-xs select-none">$</span>
      <input
        ref="inputRef"
        v-model="draft"
        type="text"
        aria-label="LaTeX inline equation"
        placeholder="x^2 + 1"
        class="text-foreground w-28 min-w-[4rem] bg-transparent font-mono text-[13px] outline-none sm:w-36"
        @keydown="onKeydown"
        @blur="commit(false)"
      />
      <span class="text-muted-foreground font-mono text-xs select-none">$</span>
    </span>
  </NodeViewWrapper>
</template>
