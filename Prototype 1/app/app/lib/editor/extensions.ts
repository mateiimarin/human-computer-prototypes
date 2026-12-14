import katex from "katex";
import { Extension, InputRule, mergeAttributes, Node } from "@tiptap/core";
import Heading from "@tiptap/extension-heading";
import CodeBlock from "@tiptap/extension-code-block";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import { VueNodeViewRenderer } from "@tiptap/vue-3";
import InlineMathView from "~/components/session/editor/InlineMathView.vue";
import BlockMathView from "~/components/session/editor/BlockMathView.vue";
import CodeBlockView from "~/components/session/editor/CodeBlockView.vue";
import { loadHighlighter, type Highlighter } from "~/components/ui/code-block/highlighter";

/** Renders plain text with inline $...$ LaTeX into safe HTML for non-editable ProseMirror widget decorations. */
function renderMiniRichHtml(text: string): string {
  const escape = (s: string) =>
    s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  return text
    .split(/(\$[^$\n]+\$)/g)
    .filter(Boolean)
    .map((part) => {
      if (/^\$[^$\n]+\$$/.test(part)) {
        try {
          return katex.renderToString(part.slice(1, -1), {
            displayMode: false,
            output: "htmlAndMathml",
            trust: false,
            strict: "ignore",
            throwOnError: true,
          });
        } catch {
          return `<code>${escape(part)}</code>`;
        }
      }
      return escape(part);
    })
    .join("");
}

/**
 * Extends standard Tiptap Heading with an optional `stepIndex` attribute (0..2) so the three
 * pre-populated step headings remain fully editable Notion headings while anchoring step hints,
 * review feedback callouts, completion markers, and cursor-step tracking.
 */
export const StepHeading = Heading.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      stepIndex: {
        default: null,
        parseHTML: (element: HTMLElement) => {
          const v = element.getAttribute("data-step-index");
          return v !== null && v !== "" ? Number(v) : null;
        },
        renderHTML: (attributes: Record<string, unknown>) => {
          if (attributes.stepIndex === null || attributes.stepIndex === undefined) return {};
          return {
            "data-step-index": String(attributes.stepIndex),
            id: `attempt-step-${attributes.stepIndex}`,
          };
        },
      },
    };
  },
});

/** Inline KaTeX math node (`$...$`). Auto-converts typed `$formula$` into an interactive rendered equation. */
export const InlineMath = Node.create({
  name: "inlineMath",
  group: "inline",
  inline: true,
  atom: true,
  selectable: true,

  addAttributes() {
    return {
      latex: { default: "" },
    };
  },

  parseHTML() {
    return [{ tag: 'span[data-type="inline-math"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["span", mergeAttributes(HTMLAttributes, { "data-type": "inline-math" })];
  },

  addInputRules() {
    return [
      new InputRule({
        find: /(?:^|[^$])(\$((?!\s)[^$\n]+?(?<!\s))\$)$/,
        handler: ({ state, range, match }) => {
          const full = match[1];
          const latex = match[2];
          if (!full || !latex) return null;
          const start = range.to - full.length;
          state.tr.replaceWith(start, range.to, this.type.create({ latex }));
        },
      }),
    ];
  },

  addNodeView() {
    return VueNodeViewRenderer(InlineMathView);
  },
});

/** Block display KaTeX math node (`$$...$$`). Typing `$$ ` at the start of a line creates one. */
export const BlockMath = Node.create({
  name: "blockMath",
  group: "block",
  atom: true,
  selectable: true,

  addAttributes() {
    return {
      latex: { default: "" },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-type="block-math"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes(HTMLAttributes, { "data-type": "block-math" })];
  },

  addInputRules() {
    return [
      new InputRule({
        find: /^\$\$\s$/,
        handler: ({ state, range }) => {
          state.tr.replaceWith(range.from - 1, range.to, this.type.create({ latex: "" }));
        },
      }),
    ];
  },

  addNodeView() {
    return VueNodeViewRenderer(BlockMathView);
  },
});

const codeHighlightKey = new PluginKey<DecorationSet>("codeHighlight");
// Loaded highlighters by language; null means the language has no grammar (plain text)
const highlighters = new Map<string, Highlighter | null>();
const loading = new Set<string>();

/** Colors every code block's tokens with the shadcn code-block highlighter (shiki), as inline decorations. */
function highlightDecorations(doc: import("@tiptap/pm/model").Node, onLoaded: () => void): DecorationSet {
  const decorations: Decoration[] = [];
  doc.descendants((node, pos) => {
    if (node.type.name !== "codeBlock") return;
    const lang = String(node.attrs.language || "text").toLowerCase();
    if (!highlighters.has(lang)) {
      if (!loading.has(lang) && typeof window !== "undefined") {
        loading.add(lang);
        loadHighlighter(lang)
          .catch(() => null)
          .then((h) => {
            highlighters.set(lang, h);
            loading.delete(lang);
            onLoaded();
          });
      }
      return false;
    }
    const highlighter = highlighters.get(lang);
    if (!highlighter || !node.textContent) return false;
    let from = pos + 1;
    for (const line of highlighter.highlight(node.textContent).lines) {
      for (const token of line) {
        const to = from + token.content.length;
        const style = token.htmlStyle ? Object.entries(token.htmlStyle).map(([k, v]) => `${k}:${v}`).join(";") : "";
        if (style && token.content.trim()) decorations.push(Decoration.inline(from, to, { style, class: "code-token" }));
        from = to;
      }
      from += 1; // the newline
    }
    return false;
  });
  return DecorationSet.create(doc, decorations);
}

/** Code block with a language picker, copy action, Tab indentation and syntax highlighting. */
export const CodeBlockWithLang = CodeBlock.extend({
  addProseMirrorPlugins() {
    let view: import("@tiptap/pm/view").EditorView | null = null;
    const refresh = () => {
      if (view && !(view as { isDestroyed?: boolean }).isDestroyed) view.dispatch(view.state.tr.setMeta(codeHighlightKey, true));
    };
    return [
      ...(this.parent?.() ?? []),
      new Plugin<DecorationSet>({
        key: codeHighlightKey,
        state: {
          init: (_, { doc }) => highlightDecorations(doc, refresh),
          apply: (tr, old) => (tr.docChanged || tr.getMeta(codeHighlightKey) ? highlightDecorations(tr.doc, refresh) : old),
        },
        props: {
          decorations: (state) => codeHighlightKey.getState(state),
        },
        view(v) {
          view = v;
          return { destroy: () => (view = null) };
        },
      }),
    ];
  },
  addKeyboardShortcuts() {
    return {
      ...this.parent?.(),
      Tab: () => {
        if (!this.editor.isActive("codeBlock")) return false;
        return this.editor.commands.insertContent("  ");
      },
    };
  },
  addNodeView() {
    return VueNodeViewRenderer(CodeBlockView);
  },
});

export interface StepDecorationState {
  scaffolds: string[];
  scaffoldVisible: boolean;
  filled: boolean[];
  gapStep: number | null;
  gapTitle: string;
  gapExplanation: string | null;
  flashStep: number | null;
}

export const stepDecorationsKey = new PluginKey("stepDecorations");

/**
 * Renders non-destructive step hints, review gap banners, completion state, and focus-flash
 * decorations on step headings without polluting the student's editable text.
 */
export const StepDecorations = Extension.create<{ getState: () => StepDecorationState }>({
  name: "stepDecorations",

  addOptions() {
    return {
      getState: () => ({
        scaffolds: [],
        scaffoldVisible: false,
        filled: [false, false, false],
        gapStep: null,
        gapTitle: "",
        gapExplanation: null,
        flashStep: null,
      }),
    };
  },

  addProseMirrorPlugins() {
    const getState = this.options.getState;

    return [
      new Plugin({
        key: stepDecorationsKey,
        props: {
          decorations(state) {
            const info = getState();
            const decorations: Decoration[] = [];

            state.doc.forEach((node, offset) => {
              if (node.type.name !== "heading") return;
              const idx = node.attrs.stepIndex;
              if (typeof idx !== "number" || idx < 0 || idx > 2) return;

              const classes: string[] = ["sheet-step-heading"];
              if (info.filled[idx]) classes.push("is-step-filled");
              if (info.gapStep === idx) classes.push("is-step-gap");
              if (info.flashStep === idx) classes.push("is-step-flash");

              decorations.push(
                Decoration.node(offset, offset + node.nodeSize, {
                  class: classes.join(" "),
                  "data-step-number": String(idx + 1),
                }),
              );

              const afterHeadingPos = offset + node.nodeSize;

              // Non-destructive step hint widget
              if (info.scaffoldVisible && info.scaffolds[idx]) {
                const scaffoldText = info.scaffolds[idx]!;
                decorations.push(
                  Decoration.widget(
                    afterHeadingPos,
                    () => {
                      const el = document.createElement("div");
                      el.className = "sheet-step-hint";
                      el.contentEditable = "false";
                      el.innerHTML = `<span class="sheet-step-hint-icon" aria-hidden="true">✦</span><span>${renderMiniRichHtml(scaffoldText)}</span>`;
                      return el;
                    },
                    { side: -2, key: `hint-${idx}-${scaffoldText}` },
                  ),
                );
              }

              // Non-destructive review feedback banner on the flagged step
              if (info.gapStep === idx && info.gapTitle) {
                const titleHtml = renderMiniRichHtml(info.gapTitle);
                const exp = info.gapExplanation;
                decorations.push(
                  Decoration.widget(
                    afterHeadingPos,
                    () => {
                      const el = document.createElement("div");
                      el.className = "sheet-step-gap";
                      el.contentEditable = "false";
                      const titleP = document.createElement("p");
                      titleP.className = "sheet-step-gap-title";
                      titleP.innerHTML = titleHtml;
                      el.appendChild(titleP);
                      if (exp) {
                        const expP = document.createElement("p");
                        expP.className = "sheet-step-gap-exp";
                        expP.textContent = `You explained: “${exp}”`;
                        el.appendChild(expP);
                      }
                      return el;
                    },
                    { side: -1, key: `gap-${idx}-${info.gapTitle}-${exp ?? ""}` },
                  ),
                );
              }
            });

            return DecorationSet.create(state.doc, decorations);
          },
        },
      }),
    ];
  },
});
