<script setup lang="ts">
import {
  Bold,
  Code,
  CodeXml,
  Heading2,
  Heading3,
  Italic,
  List,
  ListOrdered,
  Minus,
  Quote,
  Redo2,
  Sigma,
  SquareRadical,
  Undo2,
} from "@lucide/vue";
import type { Editor as CoreEditor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import { EditorContent, useEditor } from "@tiptap/vue-3";
import type { TaskContent } from "~/data/types";
import { createSolutionDoc, extractBlocksFromDoc, type EditorJsonNode } from "~/lib/editor/solutionDoc";
import {
  BlockMath,
  CodeBlockWithLang,
  InlineMath,
  StepDecorations,
  stepDecorationsKey,
  StepHeading,
  type StepDecorationState,
} from "~/lib/editor/extensions";

const props = defineProps<{
  content: TaskContent;
  gapStep: number | null;
  gapTitle: string;
  gapExplanation: string | null;
}>();

const s = useSession();
const flashStep = ref<number | null>(null);
const wrapperRef = ref<HTMLElement | null>(null);

// Slash-command menu state
interface SlashItem {
  id: string;
  label: string;
  description: string;
  keywords: string;
  icon: Component;
  run: () => void;
}

const slashOpen = ref(false);
const slashQuery = ref("");
const slashIndex = ref(0);
const slashRange = ref<{ from: number; to: number } | null>(null);
const slashPos = ref({ top: 0, left: 0 });

const filled = computed(() => s.value.blocks.map((b) => !!b.trim()));
const stepLabels = computed(() => props.content.steps.map((st) => st.label));

function getDecorationState(): StepDecorationState {
  return {
    scaffolds: props.content.steps.map((st) => st.scaffold),
    scaffoldVisible: s.value.scaffoldVisible,
    filled: filled.value,
    gapStep: props.gapStep,
    gapTitle: props.gapTitle,
    gapExplanation: props.gapExplanation,
    flashStep: flashStep.value,
  };
}

function resolveStepAtPos(doc: { forEach: (fn: (node: any, offset: number) => void) => void }, pos: number): number {
  let active = 0;
  doc.forEach((node, offset) => {
    if (offset <= pos && node.type.name === "heading") {
      const idx = node.attrs.stepIndex;
      if (typeof idx === "number" && idx >= 0 && idx <= 2) {
        active = idx;
      }
    }
  });
  return active;
}

const initialDoc = computed<EditorJsonNode>(() => {
  if (s.value.doc) return s.value.doc as EditorJsonNode;
  return createSolutionDoc(props.content, s.value.blocks);
});

const editor = useEditor({
  content: initialDoc.value,
  extensions: [
    StarterKit.configure({
      heading: false,
      codeBlock: false,
    }),
    StepHeading.configure({ levels: [1, 2, 3] }),
    CodeBlockWithLang,
    InlineMath,
    BlockMath,
    Placeholder.configure({
      showOnlyCurrent: false,
      includeChildren: true,
      placeholder: ({ node, pos, editor: ed }) => {
        if (node.type.name === "heading") return "Heading";
        if (node.type.name === "paragraph") {
          // If this paragraph sits directly after a step heading, show that step's helpful placeholder
          const resolved = ed.state.doc.resolve(pos);
          if (resolved.depth === 0) {
            const index = resolved.index(0);
            if (index > 0) {
              const prev = ed.state.doc.child(index - 1);
              const stepIdx = prev?.attrs?.stepIndex;
              if (prev?.type.name === "heading" && typeof stepIdx === "number" && props.content.steps[stepIdx]) {
                return props.content.steps[stepIdx]!.placeholder;
              }
            }
          }
          // For any other focused empty paragraph, subtly advertise slash commands & math
          const sel = ed.state.selection;
          if (sel.from >= pos && sel.to <= pos + node.nodeSize) {
            return "Type / for blocks, or $…$ for math";
          }
        }
        return "";
      },
    }),
    StepDecorations.configure({
      getState: getDecorationState,
    }),
  ],
  editorProps: {
    attributes: {
      class: "solution-prose outline-none",
      "aria-label": "Your solution sheet",
      "data-testid": "solution-editor",
    },
    handleKeyDown(_view, event) {
      if (!slashOpen.value) return false;
      const items = filteredSlashItems.value;
      if (event.key === "ArrowDown") {
        event.preventDefault();
        if (items.length) slashIndex.value = (slashIndex.value + 1) % items.length;
        return true;
      }
      if (event.key === "ArrowUp") {
        event.preventDefault();
        if (items.length) slashIndex.value = (slashIndex.value - 1 + items.length) % items.length;
        return true;
      }
      if (event.key === "Enter") {
        event.preventDefault();
        const chosen = items[slashIndex.value];
        if (chosen) executeSlashItem(chosen);
        else closeSlash();
        return true;
      }
      if (event.key === "Escape") {
        event.preventDefault();
        closeSlash();
        return true;
      }
      return false;
    },
  },
  onUpdate({ editor: ed }) {
    const json = ed.getJSON() as EditorJsonNode;
    s.value.doc = json as Record<string, unknown>;
    const nextBlocks = extractBlocksFromDoc(json, stepLabels.value);
    for (let i = 0; i < 3; i++) {
      if (s.value.blocks[i] !== nextBlocks[i]) {
        s.value.blocks[i] = nextBlocks[i]!;
      }
    }
    s.value.activeStep = resolveStepAtPos(ed.state.doc, ed.state.selection.from);
    updateSlashMenu(ed);
  },
  onSelectionUpdate({ editor: ed }) {
    s.value.activeStep = resolveStepAtPos(ed.state.doc, ed.state.selection.from);
    updateSlashMenu(ed);
  },
});

const slashItems = computed<SlashItem[]>(() => {
  const ed = editor.value;
  if (!ed) return [];
  return [
    {
      id: "inline-math",
      label: "Inline math",
      description: "Formula inside text ($x^2$)",
      keywords: "math formula equation latex inline $",
      icon: Sigma,
      run: () => ed.chain().focus().insertContent({ type: "inlineMath", attrs: { latex: "" } }).run(),
    },
    {
      id: "block-math",
      label: "Equation block",
      description: "Centered display math ($$…$$)",
      keywords: "math equation display block latex $$",
      icon: SquareRadical,
      run: () => ed.chain().focus().insertContent({ type: "blockMath", attrs: { latex: "" } }).run(),
    },
    {
      id: "code-block",
      label: "Code block",
      description: "Formatted code snippet",
      keywords: "code snippet python pseudocode block",
      icon: CodeXml,
      run: () => ed.chain().focus().toggleCodeBlock({ language: "python" }).run(),
    },
    {
      id: "h2",
      label: "Heading 2",
      description: "Major section heading",
      keywords: "heading h2 title section",
      icon: Heading2,
      run: () => ed.chain().focus().toggleHeading({ level: 2 }).run(),
    },
    {
      id: "h3",
      label: "Heading 3",
      description: "Subheading or case label",
      keywords: "heading h3 subheading case",
      icon: Heading3,
      run: () => ed.chain().focus().toggleHeading({ level: 3 }).run(),
    },
    {
      id: "bullet-list",
      label: "Bullet list",
      description: "Unordered list of points",
      keywords: "bullet list ul points",
      icon: List,
      run: () => ed.chain().focus().toggleBulletList().run(),
    },
    {
      id: "ordered-list",
      label: "Numbered list",
      description: "Sequential numbered steps",
      keywords: "numbered ordered list ol steps",
      icon: ListOrdered,
      run: () => ed.chain().focus().toggleOrderedList().run(),
    },
    {
      id: "quote",
      label: "Quote",
      description: "Highlighted note or claim",
      keywords: "quote callout blockquote claim",
      icon: Quote,
      run: () => ed.chain().focus().toggleBlockquote().run(),
    },
    {
      id: "divider",
      label: "Divider",
      description: "Subtle horizontal separator",
      keywords: "divider hr line separator",
      icon: Minus,
      run: () => ed.chain().focus().setHorizontalRule().run(),
    },
  ];
});

const filteredSlashItems = computed(() => {
  const q = slashQuery.value.trim().toLowerCase();
  if (!q) return slashItems.value;
  return slashItems.value.filter(
    (item) =>
      item.label.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q) ||
      item.keywords.includes(q),
  );
});

function closeSlash() {
  slashOpen.value = false;
  slashQuery.value = "";
  slashRange.value = null;
  slashIndex.value = 0;
}

function updateSlashMenu(ed: CoreEditor) {
  const { selection } = ed.state;
  if (!selection.empty || ed.isActive("codeBlock")) {
    closeSlash();
    return;
  }
  const $from = selection.$from;
  const textBefore = $from.parent.textBetween(0, $from.parentOffset, "\ufffc", "\ufffc");
  const match = textBefore.match(/(?:^|\s)\/([a-zA-Z0-9-]*)$/);
  if (!match) {
    closeSlash();
    return;
  }
  const query = match[1] ?? "";
  const slashLen = query.length + 1;
  const from = selection.from - slashLen;
  const to = selection.from;

  slashQuery.value = query;
  slashRange.value = { from, to };
  slashIndex.value = 0;

  // Position relative to wrapper
  const coords = ed.view.coordsAtPos(selection.from);
  const rect = wrapperRef.value?.getBoundingClientRect();
  if (rect) {
    const left = Math.max(12, Math.min(coords.left - rect.left, rect.width - 268));
    slashPos.value = {
      top: coords.bottom - rect.top + 8,
      left,
    };
  }
  slashOpen.value = true;
}

function executeSlashItem(item: SlashItem) {
  const ed = editor.value;
  if (!ed) return;
  const range = slashRange.value;
  closeSlash();
  if (range) {
    ed.chain().focus().deleteRange(range).run();
  }
  item.run();
}

function refreshDecorations() {
  const ed = editor.value;
  if (!ed || ed.isDestroyed) return;
  ed.view.dispatch(ed.state.tr.setMeta(stepDecorationsKey, true));
}

watch(
  [
    () => s.value.scaffoldVisible,
    () => props.gapStep,
    () => props.gapTitle,
    () => props.gapExplanation,
    filled,
    flashStep,
  ],
  refreshDecorations,
);

// If blocks are replaced externally (e.g. loadSample), rebuild the editor document cleanly
watch(
  () => s.value.doc,
  (nextDoc) => {
    const ed = editor.value;
    if (!ed || ed.isDestroyed || nextDoc !== null) return;
    ed.commands.setContent(createSolutionDoc(props.content, s.value.blocks), { emitUpdate: false });
    refreshDecorations();
  },
);

/** Scrolls smoothly to step `i` inside the unified sheet, places the caret in its body, and flashes it. */
function focusStep(i: number) {
  const ed = editor.value;
  if (!ed || ed.isDestroyed) return;

  let headingPos: number | null = null;
  let headingEnd: number | null = null;

  ed.state.doc.forEach((node, offset) => {
    if (headingPos === null && node.type.name === "heading" && node.attrs.stepIndex === i) {
      headingPos = offset;
      headingEnd = offset + node.nodeSize;
    }
  });

  if (headingPos !== null && headingEnd !== null) {
    // Move cursor to the end of the first content node under this step heading, or right after the heading
    const afterPos = Math.min(headingEnd + 1, ed.state.doc.content.size);
    const resolved = ed.state.doc.resolve(afterPos);
    const parentEnd = resolved.parent.type.name === "doc" ? afterPos : resolved.end();
    ed.chain().focus().setTextSelection(parentEnd).run();

    nextTick(() => {
      const domEl = document.getElementById(`attempt-step-${i}`);
      domEl?.scrollIntoView({ block: "center", behavior: "smooth" });
    });
  } else {
    ed.commands.focus();
  }

  s.value.activeStep = i;
  flashStep.value = i;
  setTimeout(() => {
    if (flashStep.value === i) flashStep.value = null;
  }, 1600);
}

/** Programmatic helper for tests / accessibility: replaces the body text of step `i` while keeping the sheet intact. */
function setStepText(i: number, text: string) {
  s.value.blocks[i] = text;
  const ed = editor.value;
  if (!ed || ed.isDestroyed) return;
  const doc = createSolutionDoc(props.content, s.value.blocks);
  s.value.doc = doc as Record<string, unknown>;
  ed.commands.setContent(doc, { emitUpdate: false });
  s.value.activeStep = i;
  refreshDecorations();
}

defineExpose({ focusStep, setStepText });

const toolBtn =
  "inline-flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-foreground/7 hover:text-foreground disabled:opacity-35";
const toolBtnActive = "bg-foreground/10 text-foreground";
</script>

<template>
  <div ref="wrapperRef" class="bg-card border-border/80 relative rounded-2xl border shadow-small">
    <!-- Subtle, calm formatting toolbar -->
    <div
      v-if="editor"
      class="border-border/65 bg-background/45 flex flex-wrap items-center gap-0.5 rounded-t-2xl border-b px-3 py-2"
      role="toolbar"
      aria-label="Solution formatting"
    >
      <button
        type="button"
        :class="[toolBtn, editor.isActive('heading', { level: 2 }) ? toolBtnActive : '']"
        title="Heading 2"
        aria-label="Heading 2"
        @click="editor.chain().focus().toggleHeading({ level: 2 }).run()"
      >
        <Heading2 class="size-4" />
      </button>
      <button
        type="button"
        :class="[toolBtn, editor.isActive('heading', { level: 3 }) ? toolBtnActive : '']"
        title="Heading 3"
        aria-label="Heading 3"
        @click="editor.chain().focus().toggleHeading({ level: 3 }).run()"
      >
        <Heading3 class="size-4" />
      </button>

      <span class="bg-border mx-1 h-4 w-px" aria-hidden="true" />

      <button
        type="button"
        :class="[toolBtn, editor.isActive('bold') ? toolBtnActive : '']"
        title="Bold (⌘B)"
        aria-label="Bold"
        @click="editor.chain().focus().toggleBold().run()"
      >
        <Bold class="size-4" />
      </button>
      <button
        type="button"
        :class="[toolBtn, editor.isActive('italic') ? toolBtnActive : '']"
        title="Italic (⌘I)"
        aria-label="Italic"
        @click="editor.chain().focus().toggleItalic().run()"
      >
        <Italic class="size-4" />
      </button>
      <button
        type="button"
        :class="[toolBtn, editor.isActive('code') ? toolBtnActive : '']"
        title="Inline code"
        aria-label="Inline code"
        @click="editor.chain().focus().toggleCode().run()"
      >
        <Code class="size-4" />
      </button>

      <span class="bg-border mx-1 h-4 w-px" aria-hidden="true" />

      <button
        type="button"
        :class="[toolBtn, editor.isActive('bulletList') ? toolBtnActive : '']"
        title="Bullet list"
        aria-label="Bullet list"
        @click="editor.chain().focus().toggleBulletList().run()"
      >
        <List class="size-4" />
      </button>
      <button
        type="button"
        :class="[toolBtn, editor.isActive('orderedList') ? toolBtnActive : '']"
        title="Numbered list"
        aria-label="Numbered list"
        @click="editor.chain().focus().toggleOrderedList().run()"
      >
        <ListOrdered class="size-4" />
      </button>
      <button
        type="button"
        :class="[toolBtn, editor.isActive('blockquote') ? toolBtnActive : '']"
        title="Quote"
        aria-label="Quote"
        @click="editor.chain().focus().toggleBlockquote().run()"
      >
        <Quote class="size-4" />
      </button>

      <span class="bg-border mx-1 h-4 w-px" aria-hidden="true" />

      <button
        type="button"
        class="text-muted-foreground hover:bg-foreground/7 hover:text-foreground inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-semibold transition-colors"
        title="Insert inline math ($…$)"
        aria-label="Insert inline math"
        @click="editor.chain().focus().insertContent({ type: 'inlineMath', attrs: { latex: '' } }).run()"
      >
        <Sigma class="size-3.5" />
        <span class="hidden sm:inline">Math</span>
      </button>
      <button
        type="button"
        class="text-muted-foreground hover:bg-foreground/7 hover:text-foreground inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-semibold transition-colors"
        title="Insert equation block ($$…$$)"
        aria-label="Insert equation block"
        @click="editor.chain().focus().insertContent({ type: 'blockMath', attrs: { latex: '' } }).run()"
      >
        <SquareRadical class="size-3.5" />
        <span class="hidden sm:inline">Equation</span>
      </button>
      <button
        type="button"
        :class="[
          'text-muted-foreground hover:bg-foreground/7 hover:text-foreground inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-semibold transition-colors',
          editor.isActive('codeBlock') ? toolBtnActive : '',
        ]"
        title="Insert code block"
        aria-label="Insert code block"
        @click="editor.chain().focus().toggleCodeBlock({ language: 'python' }).run()"
      >
        <CodeXml class="size-3.5" />
        <span class="hidden sm:inline">Code</span>
      </button>

      <span class="bg-border mx-1 hidden h-4 w-px sm:inline-block" aria-hidden="true" />

      <button
        type="button"
        :class="toolBtn"
        :disabled="!editor.can().undo()"
        title="Undo"
        aria-label="Undo"
        @click="editor.chain().focus().undo().run()"
      >
        <Undo2 class="size-3.5" />
      </button>
      <button
        type="button"
        :class="toolBtn"
        :disabled="!editor.can().redo()"
        title="Redo"
        aria-label="Redo"
        @click="editor.chain().focus().redo().run()"
      >
        <Redo2 class="size-3.5" />
      </button>

      <span class="text-muted-foreground/75 ml-auto hidden pr-1 text-[11.5px] font-medium md:inline">
        Type <kbd class="bg-foreground/6 rounded px-1 py-0.5 font-mono text-[10.5px]">/</kbd> for blocks
      </span>
    </div>

    <!-- Continuous Notion-like paper canvas -->
    <div class="min-h-[440px] cursor-text px-6 py-6 sm:px-9 sm:py-7" @click="editor?.commands.focus()">
      <EditorContent :editor="editor" @click.stop />
    </div>

    <!-- Notion-style slash command menu -->
    <div
      v-if="slashOpen && filteredSlashItems.length"
      class="bg-popover border-border/90 absolute z-40 w-64 overflow-hidden rounded-xl border p-1.5 shadow-medium"
      :style="{ top: `${slashPos.top}px`, left: `${slashPos.left}px` }"
      role="listbox"
      aria-label="Insert block"
      @mousedown.prevent
    >
      <p class="text-muted-foreground px-2.5 pt-1 pb-1.5 text-[10.5px] font-bold tracking-wider uppercase">Insert block</p>
      <button
        v-for="(item, idx) in filteredSlashItems"
        :key="item.id"
        type="button"
        role="option"
        :aria-selected="idx === slashIndex"
        class="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors"
        :class="idx === slashIndex ? 'bg-accent text-foreground' : 'text-foreground/85 hover:bg-accent/60'"
        @mouseenter="slashIndex = idx"
        @click="executeSlashItem(item)"
      >
        <span class="bg-background border-border/80 grid size-7 shrink-0 place-items-center rounded-md border">
          <component :is="item.icon" class="size-3.5" />
        </span>
        <span class="min-w-0">
          <span class="block text-xs leading-tight font-semibold">{{ item.label }}</span>
          <span class="text-muted-foreground block truncate text-[11px]">{{ item.description }}</span>
        </span>
      </button>
    </div>
  </div>
</template>

<style scoped>
/* Notion-style notebook typography & structured step headings */
:deep(.solution-prose) {
  font-size: 16px;
  line-height: 1.75;
  color: var(--foreground);
}

:deep(.solution-prose > *:first-child) {
  margin-top: 0;
}

:deep(.solution-prose p) {
  margin: 0.4rem 0;
}

/* Placeholder styling for empty paragraphs */
:deep(.solution-prose .is-empty::before) {
  content: attr(data-placeholder);
  float: left;
  height: 0;
  color: color-mix(in srgb, var(--muted-foreground) 60%, transparent);
  pointer-events: none;
}

/* Regular headings (custom user headings) */
:deep(.solution-prose h1) {
  font-family: var(--font-heading);
  font-size: 1.5rem;
  font-weight: 700;
  line-height: 1.25;
  margin-top: 1.5rem;
  margin-bottom: 0.4rem;
}

:deep(.solution-prose h2) {
  font-family: var(--font-heading);
  font-size: 1.2rem;
  font-weight: 700;
  line-height: 1.3;
  margin-top: 1.75rem;
  margin-bottom: 0.35rem;
}

:deep(.solution-prose h3) {
  font-family: var(--font-heading);
  font-size: 1.05rem;
  font-weight: 700;
  line-height: 1.35;
  margin-top: 1.15rem;
  margin-bottom: 0.25rem;
}

/* Structured step headings inside the unified Notion sheet */
:deep(.solution-prose h2.sheet-step-heading) {
  position: relative;
  display: flex;
  align-items: center;
  gap: 0.6rem;
  margin-top: 2rem;
  margin-bottom: 0.4rem;
  padding-top: 1.25rem;
  border-top: 1px solid color-mix(in srgb, var(--border) 65%, transparent);
  border-radius: 0.5rem;
  transition: background-color 450ms ease;
}

:deep(.solution-prose h2.sheet-step-heading:first-child) {
  margin-top: 0;
  padding-top: 0;
  border-top: none;
}

:deep(.solution-prose h2.sheet-step-heading::before) {
  content: attr(data-step-number);
  display: inline-grid;
  place-items: center;
  width: 1.45rem;
  height: 1.45rem;
  flex-shrink: 0;
  border-radius: 9999px;
  font-family: var(--font-body);
  font-size: 0.72rem;
  font-weight: 700;
  background: color-mix(in srgb, var(--foreground) 8%, transparent);
  color: var(--muted-foreground);
  transition:
    background-color 300ms ease,
    color 300ms ease;
}

:deep(.solution-prose h2.sheet-step-heading.is-step-filled::before) {
  background: var(--forest);
  color: #ffffff;
}

:deep(.solution-prose h2.sheet-step-heading.is-step-gap::before) {
  background: var(--warning);
  color: var(--warning-foreground);
}

:deep(.solution-prose h2.sheet-step-heading.is-step-flash) {
  background: color-mix(in srgb, var(--guidance) 75%, transparent);
  padding-inline: 0.5rem;
  margin-inline: -0.5rem;
}

/* Non-destructive inline step hint decoration */
:deep(.sheet-step-hint) {
  display: flex;
  align-items: flex-start;
  gap: 0.45rem;
  margin: 0.15rem 0 0.55rem;
  padding: 0.45rem 0.7rem;
  border-radius: 0.65rem;
  background: color-mix(in srgb, var(--guidance) 55%, transparent);
  color: var(--guidance-foreground);
  font-size: 0.86rem;
  line-height: 1.45;
  font-weight: 500;
  user-select: none;
}

:deep(.sheet-step-hint-icon) {
  flex-shrink: 0;
  opacity: 0.85;
}

/* Non-destructive inline review feedback banner on a flagged step */
:deep(.sheet-step-gap) {
  margin: 0.25rem 0 0.65rem;
  padding: 0.65rem 0.85rem;
  border-left: 3px solid color-mix(in srgb, var(--warning-foreground) 55%, transparent);
  border-radius: 0 0.75rem 0.75rem 0;
  background: color-mix(in srgb, var(--warning) 60%, transparent);
  color: var(--warning-foreground);
  font-size: 0.875rem;
  line-height: 1.45;
  user-select: none;
}

:deep(.sheet-step-gap-title) {
  margin: 0;
  font-weight: 700;
}

:deep(.sheet-step-gap-exp) {
  margin: 0.2rem 0 0;
  opacity: 0.9;
}

/* Lists, quotes, inline code, dividers */
:deep(.solution-prose ul) {
  list-style: disc;
  padding-left: 1.4rem;
  margin: 0.45rem 0;
}

:deep(.solution-prose ol) {
  list-style: decimal;
  padding-left: 1.4rem;
  margin: 0.45rem 0;
}

:deep(.solution-prose li) {
  margin: 0.2rem 0;
}

:deep(.solution-prose blockquote) {
  border-left: 3px solid color-mix(in srgb, var(--foreground) 20%, transparent);
  padding-left: 0.9rem;
  margin: 0.6rem 0;
  color: var(--muted-foreground);
}

:deep(.solution-prose code:not(pre code)) {
  background: color-mix(in srgb, var(--foreground) 7%, transparent);
  border-radius: 0.375rem;
  padding: 0.1rem 0.35rem;
  font-family: var(--font-code);
  font-size: 0.875em;
}

:deep(.solution-prose hr) {
  border: none;
  border-top: 1px solid var(--border);
  margin: 1.25rem 0;
}
</style>
