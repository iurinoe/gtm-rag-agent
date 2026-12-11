/**
 * Heading-aware Markdown chunking.
 *
 * The knowledge base is structured Markdown, so each `## Section` is already about one idea.
 * We split on H2 headings, then pack paragraphs into chunks of at most `maxChars`.
 * When a section is too long, the next chunk repeats the previous paragraph (overlap)
 * so a sentence that depends on its neighbor is still retrievable.
 */

export interface Chunk {
  /** Stable id: "<doc>#<heading-slug>-<n>". Used for citations and idempotent upserts. */
  id: string;
  /** Source file name without extension, e.g. "icp". */
  doc: string;
  /** Document title from the H1 line. */
  docTitle: string;
  /** H2 heading the chunk belongs to (the title for text before the first H2). */
  heading: string;
  /** The chunk text. This is what the model quotes in citations. */
  content: string;
}

export interface ChunkOptions {
  maxChars?: number;
}

const DEFAULT_MAX_CHARS = 1200;

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function chunkMarkdown(doc: string, markdown: string, options: ChunkOptions = {}): Chunk[] {
  const maxChars = options.maxChars ?? DEFAULT_MAX_CHARS;
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");

  let docTitle = doc;
  const sections: { heading: string; lines: string[] }[] = [];
  let current: { heading: string; lines: string[] } | undefined;

  for (const line of lines) {
    if (line.startsWith("# ")) {
      docTitle = line.slice(2).trim();
      continue;
    }
    // Blockquotes are notes for human readers (e.g. "fictional company"), not knowledge.
    if (line.startsWith(">")) continue;

    if (line.startsWith("## ")) {
      current = { heading: line.slice(3).trim(), lines: [] };
      sections.push(current);
      continue;
    }
    if (!current) {
      current = { heading: docTitle, lines: [] };
      sections.push(current);
    }
    current.lines.push(line);
  }

  const chunks: Chunk[] = [];
  const usedIds = new Set<string>();

  for (const section of sections) {
    const paragraphs = section.lines
      .join("\n")
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .filter((p) => p.length > 0);
    if (paragraphs.length === 0) continue;

    const baseId = `${doc}#${slugify(section.heading) || "section"}`;
    for (const content of packParagraphs(paragraphs, maxChars)) {
      let n = 1;
      while (usedIds.has(`${baseId}-${n}`)) n++;
      const id = `${baseId}-${n}`;
      usedIds.add(id);
      chunks.push({ id, doc, docTitle, heading: section.heading, content });
    }
  }

  return chunks;
}

/** Greedily packs paragraphs into chunks of at most maxChars, with one paragraph of overlap. */
function packParagraphs(paragraphs: string[], maxChars: number): string[] {
  const result: string[] = [];
  let buffer: string[] = [];

  const size = (parts: string[]) => parts.join("\n\n").length;

  for (const paragraph of paragraphs) {
    if (buffer.length > 0 && size([...buffer, paragraph]) > maxChars) {
      result.push(buffer.join("\n\n"));
      const last = buffer[buffer.length - 1]!;
      // Overlap only when the repeated paragraph leaves room for new content.
      buffer = last.length + paragraph.length + 2 <= maxChars ? [last] : [];
    }
    buffer.push(paragraph);
  }
  if (buffer.length > 0) result.push(buffer.join("\n\n"));

  return result;
}

/** Text sent to the embedding model: title and heading add context the bare paragraph lacks. */
export function embeddingText(chunk: Chunk): string {
  return `${chunk.docTitle} > ${chunk.heading}\n\n${chunk.content}`;
}
