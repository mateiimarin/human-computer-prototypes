<script setup lang="ts">
import katex from "katex";
import { Check, Trash2 } from "@lucide/vue";
import { nodeViewProps, NodeViewWrapper } from "@tiptap/vue-3";

const props = defineProps(nodeViewProps);

const editing = ref(!String(props.node.attrs.latex ?? "").trim());
const draft = ref(String(props.node.attrs.latex ?? ""));
const textareaRef = ref<HTMLTextAreaElement | null>(null);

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
        displayMode: true,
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
    textareaRef.value?.focus();
    textareaRef.value?.select();
  });
}

function commit(moveCursorAfter = false) {
  const cleaned = draft.value.trim();
  if (!cleaned) {
    props.deleteNode();
    props.editor.view.focus();
    return;
  }
  props.updateAttributes({ latex: cleaned });
  editing.value = false;
  if (moveCursorAfter) {
    // Continue writing on the line after the equation, adding one if the next block isn't a paragraph
    let pos: number | undefined;
    props.editor.state.doc.descendants((n, p) => {
      if (pos !== undefined) return false;
      if (n === props.node) pos = p;
    });
    if (pos === undefined) return;
    const after = pos + props.node.nodeSize;
    if (props.editor.state.doc.nodeAt(after)?.type.name !== "paragraph") props.editor.commands.insertContentAt(after, { type: "paragraph" });
    props.editor.commands.setTextSelection(after + 1);
    props.editor.view.focus();
  }
}

function onKeydown(e: KeyboardEvent) {
  if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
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
  }
}

onMounted(() => {
  // A new, empty equation takes the focus. Two frames let the editor finish moving its own focus first.
  if (editing.value) requestAnimationFrame(() => requestAnimationFrame(() => textareaRef.value?.focus()));
});
</script>

<template>
  <NodeViewWrapper class="my-3 select-none" contenteditable="false">
    <div
      v-if="!editing"
      role="button"
      tabindex="0"
      title="Click to edit equation"
      class="hover:bg-muted cursor-pointer overflow-x-auto rounded-xl px-4 py-3 text-center transition-colors"
      :class="selected ? 'bg-brand-soft ring-brand/40 ring-2' : ''"
      @click.stop="openEditor"
      @keydown.enter.prevent="openEditor"
    >
      <div v-if="rendered.ok && rendered.html" v-html="rendered.html" />
      <p v-else class="text-destructive font-mono text-xs">{{ node.attrs.latex }}</p>
    </div>

    <div
      v-else
      class="border-brand/50 bg-card ring-brand/15 overflow-hidden rounded-xl border shadow-xs ring-3"
      @click.stop
    >
      <!-- Live rendered preview -->
      <div class="border-border/60 min-h-[52px] overflow-x-auto border-b px-4 py-2.5 text-center">
        <div v-if="rendered.ok && rendered.html" v-html="rendered.html" />
        <p v-else-if="!rendered.ok" class="text-destructive font-mono text-xs">Invalid LaTeX syntax</p>
        <p v-else class="text-muted-foreground/70 py-1.5 text-xs">Equation preview</p>
      </div>

      <!-- LaTeX source editor -->
      <div class="p-3">
        <textarea
          ref="textareaRef"
          v-model="draft"
          rows="2"
          aria-label="LaTeX block equation"
          placeholder="T(k+1) = T(k) + 2(k+1) - 1"
          class="text-foreground placeholder:text-muted-foreground/60 w-full resize-none bg-transparent font-mono text-[13px] leading-relaxed outline-none"
          @keydown="onKeydown"
        />
        <div class="mt-2 flex items-center justify-between gap-2">
          <span class="text-muted-foreground flex items-center gap-1 text-xs"><UiKbd>Ctrl</UiKbd> <UiKbd>Enter</UiKbd> to finish</span>
          <div class="flex items-center gap-1.5">
            <UiButton variant="ghost" size="xs" class="text-muted-foreground hover:text-destructive rounded-lg" @click="deleteNode()"><Trash2 /> Remove</UiButton>
            <UiButton size="xs" class="rounded-lg" @click="commit(true)"><Check /> Done</UiButton>
          </div>
        </div>
      </div>
    </div>
  </NodeViewWrapper>
</template>
