<script setup lang="ts">
import katex from "katex";
import { nodeViewProps, NodeViewWrapper } from "@tiptap/vue-3";

/**
 * Inline formula. The LaTeX is edited in a shadcn Popover rather than inside the text: the popover lives outside
 * the editor's DOM, so the editor can't take the keystrokes or the focus away while the formula is typed.
 */
const props = defineProps(nodeViewProps);

const latex = computed(() => String(props.node.attrs.latex ?? ""));
const editing = ref(false);
const draft = ref(latex.value);
const field = ref<HTMLElement | null>(null);
let cancelled = false;

function render(src: string) {
  if (!src.trim()) return { ok: true, html: "" };
  try {
    return { ok: true, html: katex.renderToString(src, { displayMode: false, output: "htmlAndMathml", trust: false, strict: "ignore", throwOnError: true }) };
  } catch {
    return { ok: false, html: "" };
  }
}
const shown = computed(() => render(latex.value));
const preview = computed(() => render(draft.value));

function openEditor() {
  draft.value = latex.value;
  cancelled = false;
  editing.value = true;
}
function focusField() {
  nextTick(() => {
    const input = field.value?.querySelector("input");
    input?.focus();
    input?.select();
  });
}

/** This formula's position in the document. getPos() can point just past an inline view, so it is checked. */
function position() {
  const p = typeof props.getPos === "function" ? props.getPos() : undefined;
  if (typeof p !== "number") return undefined;
  const doc = props.editor.state.doc;
  for (const c of [p, p - 1]) if (c >= 0 && doc.nodeAt(c)?.type.name === "inlineMath") return c;
  return undefined;
}
/** Puts the caret at `pos` and focuses the sheet straight away, so the next keystroke lands in the text. */
function caretAt(pos: number) {
  props.editor.commands.setTextSelection(pos);
  props.editor.view.focus();
}

/** Saves the formula (an empty one is removed) and puts the caret back after it when asked. */
function close(save: boolean, moveCaretAfter: boolean) {
  editing.value = false;
  const value = draft.value.trim();
  if ((save && !value) || (!save && !latex.value.trim())) {
    const pos = position();
    props.deleteNode();
    if (pos !== undefined) caretAt(pos);
    return;
  }
  const pos = position();
  if (save && value !== latex.value) props.updateAttributes({ latex: value });
  if (moveCaretAfter && pos !== undefined) caretAt(pos + 1);
}

function onOpenChange(open: boolean) {
  if (open) return openEditor();
  // Closed by a click outside (saves) or Escape (cancels)
  if (editing.value) close(!cancelled, cancelled);
}

function onKeydown(e: KeyboardEvent) {
  if (e.key === "Enter" || e.key === "Tab") {
    e.preventDefault();
    close(true, true);
  } else if (e.key === "Backspace" && !draft.value) {
    e.preventDefault();
    close(true, true);
  }
}

onMounted(() => {
  // A new, empty formula opens straight away. Two frames let the editor finish moving its own focus first.
  if (!latex.value.trim()) requestAnimationFrame(() => requestAnimationFrame(openEditor));
});
</script>

<template>
  <NodeViewWrapper as="span" class="mx-px inline-block align-baseline">
    <UiPopover :open="editing" @update:open="onOpenChange">
      <UiPopoverAnchor as-child>
        <span
          role="button"
          tabindex="0"
          :aria-label="latex ? `Formula ${latex}. Edit` : 'Empty formula. Edit'"
          class="math-chip inline-flex cursor-pointer items-baseline rounded-md px-0.5 transition-colors"
          :class="editing || selected ? 'bg-brand-soft ring-brand/40 ring-2' : 'hover:bg-foreground/6'"
          @click.stop="openEditor"
          @keydown.enter.prevent="openEditor"
        >
          <span v-if="shown.ok && shown.html" v-html="shown.html" />
          <span v-else-if="!latex" class="text-muted-foreground px-1 text-sm italic">formula</span>
          <span v-else class="bg-danger-surface text-destructive rounded px-1 font-mono text-xs">{{ latex }}</span>
        </span>
      </UiPopoverAnchor>
      <UiPopoverContent
        side="bottom"
        align="start"
        :side-offset="8"
        class="w-80 rounded-xl p-3 shadow-medium"
        @open-auto-focus.prevent="focusField"
        @close-auto-focus.prevent
        @escape-key-down="cancelled = true"
      >
        <div class="bg-muted mb-2.5 grid min-h-11 place-items-center overflow-x-auto rounded-lg px-3 py-2 text-center">
          <span v-if="preview.ok && preview.html" v-html="preview.html" />
          <span v-else-if="!preview.ok" class="text-destructive text-xs font-medium">Check the LaTeX</span>
          <span v-else class="text-muted-foreground text-xs">Preview</span>
        </div>
        <div ref="field">
          <UiInput v-model="draft" aria-label="LaTeX inline equation" placeholder="x^2 + 1" class="h-9 font-mono text-[13px]" @keydown="onKeydown" />
        </div>
        <p class="text-muted-foreground mt-2 flex items-center gap-1.5 text-xs">
          <UiKbd>Enter</UiKbd> to save <span aria-hidden="true">·</span> <UiKbd>Esc</UiKbd> to cancel
        </p>
      </UiPopoverContent>
    </UiPopover>
  </NodeViewWrapper>
</template>
