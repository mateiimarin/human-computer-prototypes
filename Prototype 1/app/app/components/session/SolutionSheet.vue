<script setup lang="ts">
import {
  Bold,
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
  /** Fill the space it is given and scroll inside, instead of growing with the text. */
  fill?: boolean;
}>();

const s = useSession();
const flashStep = ref<number | null>(null);
const wrapperRef = ref<HTMLElement | null>(null);
// The writing surface: the "/" menu's anchor is placed inside it, so it scrolls along with the text
const canvasRef = ref<HTMLElement | null>(null);

// Slash-command menu state
interface SlashItem {
  id: string;
  group: "Insert" | "Format";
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
// Where the "/" was typed, relative to the sheet: the menu's anchor
const slashAnchor = ref({ top: 0, left: 0, height: 0 });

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
      // Only an empty step shows a placeholder, on its first line. New empty lines stay empty.
      placeholder: ({ node, pos, editor: ed }) => {
        if (node.type.name === "heading") return node.attrs.stepIndex == null ? "Heading" : "";
        if (node.type.name !== "paragraph") return "";
        const resolved = ed.state.doc.resolve(pos);
        if (resolved.depth !== 0) return "";
        const index = resolved.index(0);
        const prev = index > 0 ? ed.state.doc.child(index - 1) : null;
        const stepIdx = prev?.attrs?.stepIndex;
        if (prev?.type.name === "heading" && typeof stepIdx === "number" && !filled.value[stepIdx]) return "Write your solution here";
        return "";
      },
    }),
    StepDecorations.configure({
      getState: getDecorationState,
    }),
  ],
  editorProps: {
    // Keep the line being written clear of the sheet's edges
    scrollThreshold: 96,
    scrollMargin: 96,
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

/**
 * Formulas open their own editor as soon as they are inserted. Tiptap's focus() refocuses the sheet one frame
 * later, which would close that editor again, so these insert without it.
 */
function insertInlineMath() {
  editor.value?.chain().insertContent({ type: "inlineMath", attrs: { latex: "" } }).run();
}
function insertBlockMath() {
  editor.value?.chain().insertContent({ type: "blockMath", attrs: { latex: "" } }).run();
}

const slashItems = computed<SlashItem[]>(() => {
  const ed = editor.value;
  if (!ed) return [];
  return [
    {
      id: "inline-math",
      group: "Insert",
      label: "Inline math",
      description: "A formula inside a sentence",
      keywords: "math formula equation latex inline $",
      icon: Sigma,
      run: insertInlineMath,
    },
    {
      id: "block-math",
      group: "Insert",
      label: "Equation block",
      description: "A formula on its own line",
      keywords: "math equation display block latex $$",
      icon: SquareRadical,
      run: insertBlockMath,
    },
    {
      id: "code-block",
      group: "Insert",
      label: "Code block",
      description: "Code with highlighting",
      keywords: "code snippet python pseudocode block",
      icon: CodeXml,
      run: () => ed.chain().focus().toggleCodeBlock({ language: "python" }).run(),
    },
    {
      id: "h2",
      group: "Format",
      label: "Heading 2",
      description: "Section heading",
      keywords: "heading h2 title section",
      icon: Heading2,
      run: () => ed.chain().focus().toggleHeading({ level: 2 }).run(),
    },
    {
      id: "h3",
      group: "Format",
      label: "Heading 3",
      description: "Smaller heading, e.g. for a case",
      keywords: "heading h3 subheading case",
      icon: Heading3,
      run: () => ed.chain().focus().toggleHeading({ level: 3 }).run(),
    },
    {
      id: "bullet-list",
      group: "Format",
      label: "Bullet list",
      description: "A simple list",
      keywords: "bullet list ul points",
      icon: List,
      run: () => ed.chain().focus().toggleBulletList().run(),
    },
    {
      id: "ordered-list",
      group: "Format",
      label: "Numbered list",
      description: "A list with numbers",
      keywords: "numbered ordered list ol steps",
      icon: ListOrdered,
      run: () => ed.chain().focus().toggleOrderedList().run(),
    },
    {
      id: "quote",
      group: "Format",
      label: "Quote",
      description: "Set a claim apart",
      keywords: "quote callout blockquote claim",
      icon: Quote,
      run: () => ed.chain().focus().toggleBlockquote().run(),
    },
    {
      id: "divider",
      group: "Insert",
      label: "Divider",
      description: "A thin line",
      keywords: "divider hr line separator",
      icon: Minus,
      run: () => ed.chain().focus().setHorizontalRule().run(),
    },
  ];
});

const filteredSlashItems = computed(() => {
  const q = slashQuery.value.trim().toLowerCase();
  const all = [...slashItems.value].sort((a, b) => (a.group === b.group ? 0 : a.group === "Insert" ? -1 : 1));
  if (!q) return all;
  return all.filter(
    (item) =>
      item.label.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q) ||
      item.keywords.includes(q),
  );
});

const slashGroups = computed(() =>
  (["Insert", "Format"] as const)
    .map((name) => ({ name, items: filteredSlashItems.value.filter((i) => i.group === name) }))
    .filter((g) => g.items.length),
);
const slashMenuOpen = computed(() => slashOpen.value && filteredSlashItems.value.length > 0);
// Keeps the item chosen with the arrow keys in view inside the menu's own scroll area
watch(slashIndex, () =>
  nextTick(() => document.querySelector<HTMLElement>("[data-slash-item][data-active]")?.scrollIntoView({ block: "nearest" })),
);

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

  if (slashQuery.value !== query) slashIndex.value = 0;
  slashQuery.value = query;
  slashRange.value = { from, to };

  // Anchor the menu at the "/" so it stays put while the filter is typed
  const coords = ed.view.coordsAtPos(from);
  const rect = canvasRef.value?.getBoundingClientRect();
  if (rect) slashAnchor.value = { top: coords.top - rect.top, left: coords.left - rect.left, height: coords.bottom - coords.top };
  slashOpen.value = true;
}

function executeSlashItem(item: SlashItem) {
  const ed = editor.value;
  if (!ed) return;
  const range = slashRange.value;
  closeSlash();
  if (range) ed.chain().deleteRange(range).run();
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
  "inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-foreground/6 hover:text-foreground disabled:opacity-35 [&_svg]:size-4";
const toolBtnText =
  "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-2 text-[13px] font-semibold text-muted-foreground transition-colors hover:bg-foreground/6 hover:text-foreground [&_svg]:size-4";
const toolBtnActive = "bg-foreground/8 text-foreground";
</script>

<template>
  <div ref="wrapperRef" class="bg-card border-border relative rounded-2xl border shadow-small" :class="fill ? 'flex min-h-0 flex-1 flex-col' : ''">
    <!-- One slim toolbar. Everything here is also in the / menu. -->
    <div
      v-if="editor"
      class="bg-card/95 border-border z-10 flex flex-none items-center gap-0.5 overflow-x-auto rounded-t-2xl border-b px-2.5 py-1.5 backdrop-blur-xl sm:px-4"
      :class="fill ? '' : 'sticky top-[64px]'"
      role="toolbar"
      aria-label="Solution formatting"
    >
      <button type="button" :class="[toolBtnText, editor.isActive('inlineMath') ? toolBtnActive : '']" title="Formula in a sentence" aria-label="Insert inline math" @click="insertInlineMath">
        <Sigma /> Math
      </button>
      <button type="button" :class="toolBtnText" title="Formula on its own line" aria-label="Insert equation block" @click="insertBlockMath">
        <SquareRadical /> <span class="max-sm:hidden">Equation</span>
      </button>
      <button
        type="button"
        :class="[toolBtnText, editor.isActive('codeBlock') ? toolBtnActive : '']"
        title="Code block"
        aria-label="Insert code block"
        @click="editor.chain().focus().toggleCodeBlock({ language: 'python' }).run()"
      >
        <CodeXml /> <span class="max-sm:hidden">Code</span>
      </button>

      <span class="bg-border mx-1.5 h-4 w-px shrink-0" aria-hidden="true" />

      <button type="button" :class="[toolBtn, editor.isActive('heading', { level: 2 }) ? toolBtnActive : '']" title="Heading" aria-label="Heading 2" @click="editor.chain().focus().toggleHeading({ level: 2 }).run()"><Heading2 /></button>
      <button type="button" :class="[toolBtn, editor.isActive('heading', { level: 3 }) ? toolBtnActive : '']" title="Smaller heading" aria-label="Heading 3" @click="editor.chain().focus().toggleHeading({ level: 3 }).run()"><Heading3 /></button>

      <span class="bg-border mx-1.5 h-4 w-px shrink-0" aria-hidden="true" />

      <button type="button" :class="[toolBtn, editor.isActive('bold') ? toolBtnActive : '']" title="Bold (Ctrl+B)" aria-label="Bold" @click="editor.chain().focus().toggleBold().run()"><Bold /></button>
      <button type="button" :class="[toolBtn, editor.isActive('italic') ? toolBtnActive : '']" title="Italic (Ctrl+I)" aria-label="Italic" @click="editor.chain().focus().toggleItalic().run()"><Italic /></button>
      <button type="button" :class="[toolBtn, editor.isActive('bulletList') ? toolBtnActive : '']" title="Bullet list" aria-label="Bullet list" @click="editor.chain().focus().toggleBulletList().run()"><List /></button>
      <button type="button" :class="[toolBtn, editor.isActive('orderedList') ? toolBtnActive : '']" title="Numbered list" aria-label="Numbered list" @click="editor.chain().focus().toggleOrderedList().run()"><ListOrdered /></button>
      <button type="button" :class="[toolBtn, editor.isActive('blockquote') ? toolBtnActive : '']" title="Quote" aria-label="Quote" @click="editor.chain().focus().toggleBlockquote().run()"><Quote /></button>

      <span class="flex-1" />
      <button type="button" :class="[toolBtn, 'max-sm:hidden']" :disabled="!editor.can().undo()" title="Undo (Ctrl+Z)" aria-label="Undo" @click="editor.chain().focus().undo().run()"><Undo2 /></button>
      <button type="button" :class="[toolBtn, 'max-sm:hidden']" :disabled="!editor.can().redo()" title="Redo (Ctrl+Shift+Z)" aria-label="Redo" @click="editor.chain().focus().redo().run()"><Redo2 /></button>
    </div>

    <!-- The writing surface: generous margins. In fill mode it scrolls inside the sheet, which stays in place. -->
    <div :class="fill ? 'min-h-0 flex-1 overflow-y-auto overscroll-contain' : ''" data-sheet-scroll>
      <div
        ref="canvasRef"
        class="relative cursor-text px-6 pt-7 pb-16 sm:px-14 sm:pt-10"
        :class="fill ? 'min-h-full' : 'min-h-[max(420px,calc(100dvh-330px))]'"
        @click="editor?.commands.focus()"
      >
        <EditorContent :editor="editor" @click.stop />

        <!-- Anchor for the "/" menu, at the slash -->
        <UiPopover :open="slashMenuOpen" @update:open="(open: boolean) => !open && closeSlash()">
          <UiPopoverAnchor as-child>
            <span
              class="pointer-events-none absolute w-px"
              :style="{ top: `${slashAnchor.top}px`, left: `${slashAnchor.left}px`, height: `${slashAnchor.height}px` }"
              aria-hidden="true"
            />
          </UiPopoverAnchor>
          <!-- "/" menu: a shadcn Popover + Command. It flips and scrolls inside itself, so the page never grows. -->
      <UiPopoverContent
        side="bottom"
        align="start"
        :side-offset="6"
        :collision-padding="12"
        class="w-72 overflow-hidden rounded-xl p-0 shadow-medium"
        @open-auto-focus.prevent
        @close-auto-focus.prevent
        @mousedown.prevent
      >
        <UiCommand :highlight-on-hover="false" class="rounded-xl">
          <UiCommandList aria-label="Insert block" class="max-h-[min(320px,calc(var(--reka-popover-content-available-height)-8px))] p-1">
            <UiCommandGroup v-for="g in slashGroups" :key="g.name" :heading="g.name">
              <UiCommandItem
                v-for="item in g.items"
                :key="item.id"
                :value="item.id"
                data-slash-item
                :data-active="filteredSlashItems.indexOf(item) === slashIndex ? '' : undefined"
                class="data-[highlighted]:bg-transparent data-[active]:bg-accent gap-3 rounded-lg px-2 py-1.5"
                @mousemove="slashIndex = filteredSlashItems.indexOf(item)"
                @select.prevent="executeSlashItem(item)"
              >
                <span class="bg-card border-border grid size-8 shrink-0 place-items-center rounded-md border">
                  <component :is="item.icon" class="text-foreground size-4" />
                </span>
                <span class="min-w-0">
                  <span class="block text-[13px] leading-tight font-semibold">{{ item.label }}</span>
                  <span class="text-muted-foreground block truncate text-xs">{{ item.description }}</span>
                </span>
              </UiCommandItem>
            </UiCommandGroup>
          </UiCommandList>
        </UiCommand>
      </UiPopoverContent>
    </UiPopover>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* Notion-style notebook typography & structured step headings */
:deep(.solution-prose) {
  font-size: 17px;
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
  margin-top: 2.25rem;
  margin-bottom: 0.5rem;
  padding-top: 1.5rem;
  border-top: 1px solid var(--border);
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
  width: 1.5rem;
  height: 1.5rem;
  flex-shrink: 0;
  border-radius: 9999px;
  font-family: var(--font-body);
  font-size: 0.75rem;
  font-weight: 700;
  background: color-mix(in srgb, var(--foreground) 7%, transparent);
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
  border-radius: 0.5rem;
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

:deep(.solution-prose .code-token) {
  color: var(--shiki-light);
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
