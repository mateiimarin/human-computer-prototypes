<script setup lang="ts">
import katex from "katex";

/**
 * Renders plain text and Markdown written in the solution sheet:
 * inline $math$, display $$math$$, `inline code`, **bold**, *italic*,
 * plus block elements (fenced code blocks, headings, lists, blockquotes) when present.
 */
const props = defineProps<{ text: string }>();

type InlinePart =
  | { kind: "text"; text: string }
  | { kind: "math"; html: string }
  | { kind: "code"; text: string }
  | { kind: "bold"; text: string }
  | { kind: "italic"; text: string }
  | { kind: "error"; text: string };

type BlockPart =
  | { kind: "inline"; parts: InlinePart[] }
  | { kind: "codeblock"; lang: string; code: string }
  | { kind: "display-math"; html: string; raw: string; error?: boolean }
  | { kind: "heading"; level: number; parts: InlinePart[] }
  | { kind: "list"; ordered: boolean; items: InlinePart[][] }
  | { kind: "quote"; parts: InlinePart[] };

function renderKatex(source: string, display: boolean) {
  try {
    return {
      ok: true,
      html: katex.renderToString(source, {
        displayMode: display,
        output: "htmlAndMathml",
        trust: false,
        strict: "ignore",
        throwOnError: true,
        maxExpand: 100,
        maxSize: 20,
      }),
    };
  } catch {
    return { ok: false, html: "" };
  }
}

function parseInline(text: string): InlinePart[] {
  return text
    .split(/(\$\$[\s\S]*?\$\$|\$[^$\n]+\$|`[^`\n]+`|\*\*[^*\n]+\*\*|\*[^*\n]+\*)/g)
    .filter(Boolean)
    .map((part): InlinePart => {
      if (/^`[^`\n]+`$/.test(part)) return { kind: "code", text: part.slice(1, -1) };
      if (/^\*\*[^*\n]+\*\*$/.test(part)) return { kind: "bold", text: part.slice(2, -2) };
      if (/^\*[^*\n]+\*$/.test(part)) return { kind: "italic", text: part.slice(1, -1) };
      if (/^\$\$[\s\S]+\$\$$|^\$[^$\n]+\$$/.test(part)) {
        const display = part.startsWith("$$");
        const source = part.slice(display ? 2 : 1, display ? -2 : -1);
        const res = renderKatex(source, display);
        return res.ok ? { kind: "math", html: res.html } : { kind: "error", text: part };
      }
      return { kind: "text", text: part };
    });
}

const hasBlockSyntax = computed(() =>
  /(^|\n)(```|\$\$|#{1,3}\s|> |[-*]\s|\d+\.\s)/.test(props.text),
);

const inlineOnly = computed(() => parseInline(props.text));

const blocks = computed<BlockPart[]>(() => {
  if (!hasBlockSyntax.value) return [];
  const out: BlockPart[] = [];
  const lines = props.text.replace(/\r\n/g, "\n").split("\n");
  let i = 0;

  while (i < lines.length) {
    const line = lines[i]!;
    if (!line.trim()) {
      i++;
      continue;
    }

    const fence = line.match(/^```(\w*)\s*$/);
    if (fence) {
      const lang = fence[1] || "python";
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !/^```\s*$/.test(lines[i]!)) {
        codeLines.push(lines[i]!);
        i++;
      }
      if (i < lines.length) i++;
      out.push({ kind: "codeblock", lang, code: codeLines.join("\n") });
      continue;
    }

    if (line.trim().startsWith("$$")) {
      const rest = line.trim().slice(2);
      let raw = "";
      if (rest.endsWith("$$") && rest.length >= 2) {
        raw = rest.slice(0, -2).trim();
        i++;
      } else {
        const mathLines: string[] = rest.trim() ? [rest] : [];
        i++;
        while (i < lines.length && !lines[i]!.trim().endsWith("$$")) {
          mathLines.push(lines[i]!);
          i++;
        }
        if (i < lines.length) {
          const closing = lines[i]!.trim().slice(0, -2).trim();
          if (closing) mathLines.push(closing);
          i++;
        }
        raw = mathLines.join("\n").trim();
      }
      const res = renderKatex(raw, true);
      out.push({ kind: "display-math", html: res.html, raw, error: !res.ok });
      continue;
    }

    const heading = line.match(/^(#{1,3})\s+(.+)$/);
    if (heading) {
      out.push({ kind: "heading", level: heading[1]!.length, parts: parseInline(heading[2]!.trim()) });
      i++;
      continue;
    }

    if (line.startsWith("> ")) {
      const q: string[] = [];
      while (i < lines.length && lines[i]!.startsWith("> ")) {
        q.push(lines[i]!.slice(2));
        i++;
      }
      out.push({ kind: "quote", parts: parseInline(q.join("\n")) });
      continue;
    }

    if (/^[-*]\s+/.test(line)) {
      const items: InlinePart[][] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i]!)) {
        items.push(parseInline(lines[i]!.replace(/^[-*]\s+/, "")));
        i++;
      }
      out.push({ kind: "list", ordered: false, items });
      continue;
    }

    if (/^\d+\.\s+/.test(line)) {
      const items: InlinePart[][] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i]!)) {
        items.push(parseInline(lines[i]!.replace(/^\d+\.\s+/, "")));
        i++;
      }
      out.push({ kind: "list", ordered: true, items });
      continue;
    }

    const para: string[] = [line];
    i++;
    while (
      i < lines.length &&
      lines[i]!.trim() &&
      !/^(```|\$\$|#{1,3}\s|> |[-*]\s|\d+\.\s)/.test(lines[i]!)
    ) {
      para.push(lines[i]!);
      i++;
    }
    out.push({ kind: "inline", parts: parseInline(para.join("\n")) });
  }

  return out;
});
</script>

<template>
  <!-- Fast inline path (safe inside <p>, <h3>, buttons, chat lines) -->
  <span v-if="!hasBlockSyntax" class="whitespace-pre-wrap">
    <template v-for="(part, i) in inlineOnly" :key="i">
      <span v-if="part.kind === 'math'" v-html="part.html" />
      <code v-else-if="part.kind === 'code'" class="bg-foreground/7 rounded-md px-1.5 py-0.5 font-mono text-[0.88em]">{{ part.text }}</code>
      <strong v-else-if="part.kind === 'bold'" class="font-semibold">{{ part.text }}</strong>
      <em v-else-if="part.kind === 'italic'">{{ part.text }}</em>
      <span v-else-if="part.kind === 'error'" class="bg-danger-surface text-destructive rounded px-1 font-mono text-sm">{{ part.text }}</span>
      <template v-else>{{ part.text }}</template>
    </template>
  </span>

  <!-- Block-rich path for Markdown/code/display-math written in the Notion solution sheet -->
  <div v-else class="space-y-2.5">
    <template v-for="(block, bi) in blocks" :key="bi">
      <CodeSnippet v-if="block.kind === 'codeblock'" :code="block.code" :lang="block.lang" />

      <div v-else-if="block.kind === 'display-math'" class="overflow-x-auto py-1 text-center">
        <div v-if="!block.error" v-html="block.html" />
        <span v-else class="bg-danger-surface text-destructive rounded px-1 font-mono text-sm">$$ {{ block.raw }} $$</span>
      </div>

      <p v-else-if="block.kind === 'heading'" class="font-display font-bold" :class="block.level <= 2 ? 'text-lg' : 'text-base'">
        <template v-for="(part, i) in block.parts" :key="i">
          <span v-if="part.kind === 'math'" v-html="part.html" />
          <code v-else-if="part.kind === 'code'" class="bg-foreground/7 rounded-md px-1.5 py-0.5 font-mono text-[0.88em]">{{ part.text }}</code>
          <strong v-else-if="part.kind === 'bold'">{{ part.text }}</strong>
          <em v-else-if="part.kind === 'italic'">{{ part.text }}</em>
          <template v-else>{{ part.text }}</template>
        </template>
      </p>

      <blockquote v-else-if="block.kind === 'quote'" class="border-foreground/20 text-muted-foreground border-l-3 pl-3.5 whitespace-pre-wrap">
        <template v-for="(part, i) in block.parts" :key="i">
          <span v-if="part.kind === 'math'" v-html="part.html" />
          <code v-else-if="part.kind === 'code'" class="bg-foreground/7 rounded-md px-1.5 py-0.5 font-mono text-[0.88em]">{{ part.text }}</code>
          <strong v-else-if="part.kind === 'bold'" class="font-semibold">{{ part.text }}</strong>
          <em v-else-if="part.kind === 'italic'">{{ part.text }}</em>
          <template v-else>{{ part.text }}</template>
        </template>
      </blockquote>

      <component
        :is="block.ordered ? 'ol' : 'ul'"
        v-else-if="block.kind === 'list'"
        class="space-y-1 pl-5"
        :class="block.ordered ? 'list-decimal' : 'list-disc'"
      >
        <li v-for="(item, li) in block.items" :key="li">
          <template v-for="(part, i) in item" :key="i">
            <span v-if="part.kind === 'math'" v-html="part.html" />
            <code v-else-if="part.kind === 'code'" class="bg-foreground/7 rounded-md px-1.5 py-0.5 font-mono text-[0.88em]">{{ part.text }}</code>
            <strong v-else-if="part.kind === 'bold'" class="font-semibold">{{ part.text }}</strong>
            <em v-else-if="part.kind === 'italic'">{{ part.text }}</em>
            <template v-else>{{ part.text }}</template>
          </template>
        </li>
      </component>

      <p v-else class="whitespace-pre-wrap">
        <template v-for="(part, i) in block.parts" :key="i">
          <span v-if="part.kind === 'math'" v-html="part.html" />
          <code v-else-if="part.kind === 'code'" class="bg-foreground/7 rounded-md px-1.5 py-0.5 font-mono text-[0.88em]">{{ part.text }}</code>
          <strong v-else-if="part.kind === 'bold'" class="font-semibold">{{ part.text }}</strong>
          <em v-else-if="part.kind === 'italic'">{{ part.text }}</em>
          <span v-else-if="part.kind === 'error'" class="bg-danger-surface text-destructive rounded px-1 font-mono text-sm">{{ part.text }}</span>
          <template v-else>{{ part.text }}</template>
        </template>
      </p>
    </template>
  </div>
</template>
