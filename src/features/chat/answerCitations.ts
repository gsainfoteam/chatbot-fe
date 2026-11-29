import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import type { ChatSource } from "./types";
import { isWidgetResourcePath, sourceBadge, sourceKey, uniqueSources } from "./sourceUtils.ts";

export const CITATION_TITLE = "chat-source-citation";
const parser = unified().use(remarkParse).use(remarkGfm);

interface MarkdownNode {
  type: string;
  url?: string;
  identifier?: string;
  value?: string;
  children?: MarkdownNode[];
  position?: { start: { offset?: number }; end: { offset?: number } };
}

function textContent(node: MarkdownNode): string {
  return node.value ?? node.children?.map(textContent).join("") ?? "";
}

/** Parse the entire answer so deduplication is stable across streaming blocks and rerenders. */
export function prepareAnswerCitations(text: string, sources: ChatSource[]) {
  const tree: MarkdownNode = parser.parse(text);
  const definitions = new Map<string, string>();
  const references = new Map(uniqueSources(sources).map((source) => [sourceKey(source.url)!, source]));
  const seen = new Set<string>();
  const edits: { start: number; end: number; replacement: string }[] = [];

  function walk(node: MarkdownNode, visit: (node: MarkdownNode) => void) {
    visit(node);
    node.children?.forEach((child) => walk(child, visit));
  }
  walk(tree, (node) => {
    if (node.type === "definition" && node.identifier && node.url) {
      definitions.set(node.identifier.toLowerCase(), node.url);
    }
  });
  walk(tree, (node) => {
    if (node.type !== "link" && node.type !== "linkReference") return;
    const url = node.url ?? definitions.get(node.identifier?.toLowerCase() ?? "");
    const key = url && sourceKey(url);
    const start = node.position?.start.offset;
    const end = node.position?.end.offset;
    if (!url || !key || start === undefined || end === undefined) return;
    const label = textContent(node);
    const source = references.get(key) ?? { type: "url", url, title: label === url ? undefined : label };
    references.set(key, source);
    // Leave linked images intact, and reserve the badge for the first textual citation.
    if (node.children?.some((child) => child.type === "image" || child.type === "imageReference")) return;
    if (seen.has(key)) {
      edits.push({ start, end, replacement: "" });
      return;
    }
    seen.add(key);
    // Titles belong in the reference cards; only the first inline citation gets a badge.
    const href = (isWidgetResourcePath(url) ? url : new URL(url).href).replaceAll("<", "%3C").replaceAll(">", "%3E").replaceAll('"', "%22");
    edits.push({ start, end, replacement: `[${sourceBadge(source).label}](<${href}> "${CITATION_TITLE}")` });
  });

  let markdown = text;
  for (const edit of edits.sort((a, b) => b.start - a.start)) {
    markdown = markdown.slice(0, edit.start) + edit.replacement + markdown.slice(edit.end);
  }
  return { markdown, sources: [...references.values()] };
}
