import type { Blocks, TaskContent } from "../../data/types";

export interface EditorJsonNode {
  type?: string;
  attrs?: Record<string, unknown>;
  content?: EditorJsonNode[];
  marks?: { type: string; attrs?: Record<string, unknown> }[];
  text?: string;
}

/** Parses inline Markdown (**bold**, *italic*, `code`) and $inline math$ into Tiptap inline nodes. */
function parseInline(text: string): EditorJsonNode[] {
  if (!text) return [];
  const nodes: EditorJsonNode[] = [];
  const pattern = /(\$[^$\n]+\$|`[^`\n]+`|\*\*[^*\n]+\*\*|\*[^*\n]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push({ type: "text", text: text.slice(lastIndex, match.index) });
    }
    const token = match[0];
    if (token.startsWith("$") && token.endsWith("$")) {
      nodes.push({ type: "inlineMath", attrs: { latex: token.slice(1, -1) } });
    } else if (token.startsWith("`") && token.endsWith("`")) {
      nodes.push({ type: "text", text: token.slice(1, -1), marks: [{ type: "code" }] });
    } else if (token.startsWith("**") && token.endsWith("**")) {
      nodes.push({ type: "text", text: token.slice(2, -2), marks: [{ type: "bold" }] });
    } else if (token.startsWith("*") && token.endsWith("*")) {
      nodes.push({ type: "text", text: token.slice(1, -1), marks: [{ type: "italic" }] });
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    nodes.push({ type: "text", text: text.slice(lastIndex) });
  }
  return nodes;
}

/** Converts a step's Markdown/LaTeX string into Tiptap block nodes. */
export function markdownToBlockNodes(raw: string): EditorJsonNode[] {
  const trimmed = raw.trim();
  if (!trimmed) return [{ type: "paragraph" }];

  const nodes: EditorJsonNode[] = [];
  const lines = raw.replace(/\r\n/g, "\n").split("\n");
  let i = 0;

  while (i < lines.length) {
    const line = lines[i]!;

    // Blank line
    if (!line.trim()) {
      i++;
      continue;
    }

    // Fenced code block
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
      nodes.push({
        type: "codeBlock",
        attrs: { language: lang },
        content: codeLines.length ? [{ type: "text", text: codeLines.join("\n") }] : undefined,
      });
      continue;
    }

    // Display math block ($$...$$ single-line or multi-line)
    if (line.trim().startsWith("$$")) {
      const rest = line.trim().slice(2);
      if (rest.endsWith("$$") && rest.length >= 2) {
        nodes.push({ type: "blockMath", attrs: { latex: rest.slice(0, -2).trim() } });
        i++;
        continue;
      }
      const mathLines: string[] = [];
      if (rest.trim()) mathLines.push(rest);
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
      nodes.push({ type: "blockMath", attrs: { latex: mathLines.join("\n").trim() } });
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,})$/.test(line.trim())) {
      nodes.push({ type: "horizontalRule" });
      i++;
      continue;
    }

    // Subheading (### or ##)
    const heading = line.match(/^(#{1,3})\s+(.+)$/);
    if (heading) {
      const level = Math.min(3, Math.max(1, heading[1]!.length));
      nodes.push({ type: "heading", attrs: { level }, content: parseInline(heading[2]!.trim()) });
      i++;
      continue;
    }

    // Blockquote
    if (line.startsWith("> ")) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i]!.startsWith("> ")) {
        quoteLines.push(lines[i]!.slice(2));
        i++;
      }
      nodes.push({
        type: "blockquote",
        content: [{ type: "paragraph", content: parseInline(quoteLines.join("\n")) }],
      });
      continue;
    }

    // Bullet list
    if (/^[-*]\s+/.test(line)) {
      const items: EditorJsonNode[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i]!)) {
        const text = lines[i]!.replace(/^[-*]\s+/, "");
        items.push({ type: "listItem", content: [{ type: "paragraph", content: parseInline(text) }] });
        i++;
      }
      nodes.push({ type: "bulletList", content: items });
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(line)) {
      const items: EditorJsonNode[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i]!)) {
        const text = lines[i]!.replace(/^\d+\.\s+/, "");
        items.push({ type: "listItem", content: [{ type: "paragraph", content: parseInline(text) }] });
        i++;
      }
      nodes.push({ type: "orderedList", content: items });
      continue;
    }

    // Paragraph (preserve single line breaks inside a paragraph block)
    const paraLines: string[] = [line];
    i++;
    while (
      i < lines.length &&
      lines[i]!.trim() &&
      !/^(```|\$\$|#{1,3}\s|> |[-*]\s|\d+\.\s|---|\*\*\*)/.test(lines[i]!)
    ) {
      paraLines.push(lines[i]!);
      i++;
    }
    const contentNodes: EditorJsonNode[] = [];
    paraLines.forEach((pLine, idx) => {
      if (idx > 0) contentNodes.push({ type: "hardBreak" });
      contentNodes.push(...parseInline(pLine));
    });
    nodes.push({ type: "paragraph", content: contentNodes.length ? contentNodes : undefined });
  }

  return nodes.length ? nodes : [{ type: "paragraph" }];
}

/** Builds a unified Notion-style Tiptap document pre-structured with the exercise's step headings. */
export function createSolutionDoc(content: TaskContent, blocks: Blocks): EditorJsonNode {
  const docContent: EditorJsonNode[] = [];
  content.steps.forEach((step, idx) => {
    docContent.push({
      type: "heading",
      attrs: { level: 2, stepIndex: idx },
      content: [{ type: "text", text: step.label }],
    });
    docContent.push(...markdownToBlockNodes(blocks[idx] ?? ""));
  });
  return { type: "doc", content: docContent };
}

function serializeInline(nodes?: EditorJsonNode[]): string {
  if (!nodes?.length) return "";
  return nodes
    .map((node) => {
      if (node.type === "hardBreak") return "\n";
      if (node.type === "inlineMath") {
        const latex = String(node.attrs?.latex ?? "").trim();
        return latex ? `$${latex}$` : "";
      }
      if (node.type === "text") {
        let text = node.text ?? "";
        const marks = node.marks ?? [];
        if (marks.some((m) => m.type === "code")) text = `\`${text}\``;
        if (marks.some((m) => m.type === "bold")) text = `**${text}**`;
        if (marks.some((m) => m.type === "italic")) text = `*${text}*`;
        return text;
      }
      return serializeInline(node.content);
    })
    .join("");
}

function serializeBlock(node: EditorJsonNode): string {
  switch (node.type) {
    case "paragraph":
      return serializeInline(node.content);
    case "heading": {
      const level = Number(node.attrs?.level ?? 3);
      const prefix = "#".repeat(Math.min(3, Math.max(1, level)));
      const text = serializeInline(node.content).trim();
      return text ? `${prefix} ${text}` : "";
    }
    case "blockMath": {
      const latex = String(node.attrs?.latex ?? "").trim();
      return latex ? `$$\n${latex}\n$$` : "";
    }
    case "codeBlock": {
      const lang = String(node.attrs?.language ?? "").trim();
      const code = (node.content ?? []).map((n) => n.text ?? "").join("");
      return code.trim() ? `\`\`\`${lang}\n${code}\n\`\`\`` : "";
    }
    case "bulletList":
      return (node.content ?? [])
        .map((item) => {
          const inner = (item.content ?? []).map(serializeBlock).filter(Boolean).join("\n");
          return inner ? `- ${inner}` : "";
        })
        .filter(Boolean)
        .join("\n");
    case "orderedList":
      return (node.content ?? [])
        .map((item, idx) => {
          const inner = (item.content ?? []).map(serializeBlock).filter(Boolean).join("\n");
          return inner ? `${idx + 1}. ${inner}` : "";
        })
        .filter(Boolean)
        .join("\n");
    case "blockquote":
      return (node.content ?? [])
        .map(serializeBlock)
        .filter(Boolean)
        .map((line) =>
          line
            .split("\n")
            .map((l) => `> ${l}`)
            .join("\n"),
        )
        .join("\n");
    case "horizontalRule":
      return "---";
    default:
      return serializeInline(node.content);
  }
}

/**
 * Extracts the three canonical step strings (`Blocks`) from a unified Notion-style Tiptap document.
 * Step headings with `attrs.stepIndex` (0..2) partition the sheet cleanly; if the student renames
 * or deletes headings, their writing is never lost and maps gracefully to the step buckets.
 */
export function extractBlocksFromDoc(doc: EditorJsonNode, stepLabels?: string[]): Blocks {
  const buckets: [string[], string[], string[]] = [[], [], []];
  const children = doc.content ?? [];
  let currentStep = 0;

  const normalizedLabels = (stepLabels ?? []).map((l) => l.trim().toLowerCase());

  for (const node of children) {
    if (node.type === "heading") {
      const explicit = node.attrs?.stepIndex;
      if (typeof explicit === "number" && explicit >= 0 && explicit <= 2) {
        currentStep = explicit;
        continue;
      }
      // Fallback: if the user deleted and re-typed a level-2 heading matching a step label
      if (Number(node.attrs?.level) === 2 && normalizedLabels.length) {
        const text = serializeInline(node.content).trim().toLowerCase();
        const matchIdx = normalizedLabels.indexOf(text);
        if (matchIdx >= 0 && matchIdx <= 2) {
          currentStep = matchIdx;
          continue;
        }
      }
    }

    const serialized = serializeBlock(node);
    if (serialized.trim()) {
      buckets[currentStep]!.push(serialized);
    }
  }

  return [buckets[0].join("\n\n"), buckets[1].join("\n\n"), buckets[2].join("\n\n")];
}
