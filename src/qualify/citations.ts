import type { RetrievedChunk } from "../rag/store";
import { RULES, type Citation, type InvalidCitation } from "./schema";

/**
 * Citations are checked in code, never trusted: a cited quote must appear in the chunk it
 * points to, and that chunk must be one we actually gave the model.
 *
 * Matching ignores formatting the model may reasonably drop: Markdown emphasis, bullet
 * dashes, curly quotes, case and whitespace. Words must still match exactly.
 */
export function normalizeForMatch(text: string): string {
  return text
    .toLowerCase()
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[*_`]/g, "")
    .replace(/(^|\n)\s*[-•]\s+/g, "$1")
    .replace(/^["']|["']$/g, "")
    .replace(/(\.\.\.|…)$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function validateCitations(
  citations: Citation[],
  chunks: Pick<RetrievedChunk, "id" | "content">[],
): { valid: Citation[]; invalid: InvalidCitation[] } {
  const byId = new Map(chunks.map((c) => [c.id, normalizeForMatch(c.content)]));
  const valid: Citation[] = [];
  const invalid: InvalidCitation[] = [];

  for (const citation of citations) {
    const content = byId.get(citation.chunk_id);
    const quote = normalizeForMatch(citation.quote);
    if (content === undefined) invalid.push({ ...citation, reason: "unknown_chunk" });
    else if (quote.length < RULES.minQuoteChars) invalid.push({ ...citation, reason: "quote_too_short" });
    else if (!content.includes(quote)) invalid.push({ ...citation, reason: "quote_not_found" });
    else valid.push(citation);
  }
  return { valid, invalid };
}
