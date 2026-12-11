import type { Company } from "../data/companies";
import type { Embedder } from "../llm/openai";
import type { RetrievedChunk, VectorStore } from "../rag/store";

/**
 * Multi-query retrieval.
 *
 * A company is judged on several independent criteria (industry, size, country, signals).
 * One embedding of "everything about the company" blurs them together, so we ask one
 * focused question per criterion and merge the results.
 */

export interface RetrievalSettings {
  /** Chunks kept per query before merging. */
  perQueryK: number;
  /** Chunks kept after merging. */
  maxChunks: number;
  minSimilarity: number;
}

export interface RetrievalResult {
  queries: string[];
  chunks: RetrievedChunk[];
}

/** Long untrusted text is cut before it reaches the embedding call. */
const MAX_SIGNAL_CHARS = 500;

/**
 * One query per criterion the knowledge base scores on (industry, size, country, volume,
 * systems, buying signals) plus soft disqualifiers. The volume, systems and soft-disqualifier
 * queries run even when the company data says nothing about them: the model needs the
 * thresholds to judge, or to say the fact is missing.
 */
export function qualificationQueries(company: Company): string[] {
  const signals = company.signals ? ` Company signals: ${company.signals.slice(0, MAX_SIGNAL_CHARS)}` : "";
  const queries: string[] = [];
  if (company.industry) {
    queries.push(`Is a company in ${company.industry} a good fit? Target industries, weak-fit industries and disqualified industries.`);
  }
  if (company.employee_count !== undefined) {
    queries.push(`Company size of ${company.employee_count} employees: sweet spot, minimum size and enterprise threshold.`);
  }
  if (company.country) {
    queries.push(`Selling to a company headquartered in ${company.country}: supported countries and regions outside the core list.`);
  }
  queries.push(`Invoice and transaction volume per month: strong fit, acceptable fit and too low.${signals}`);
  queries.push(`Supported ERP and accounting systems, native connectors and CSV import.${signals}`);
  queries.push(`Soft disqualifiers: reasons to nurture instead of active outreach.${signals}`);
  if (company.signals) queries.push(`Buying signals that raise the score:${signals}`);
  return queries;
}

export function emailQueries(company: Company): string[] {
  const where = company.country ? ` in ${company.country}` : "";
  const queries = [
    "Outreach guidelines for first-touch emails: tone, length, what to reference, what never to do, call to action.",
    `Case study of a similar customer: ${company.industry ?? "company"}${where}.`,
  ];
  if (company.signals) queries.push(`How Tallyflow helps with: ${company.signals.slice(0, MAX_SIGNAL_CHARS)}`);
  return queries;
}

/**
 * Embeds all queries in one call and searches each one. Merging happens in two passes:
 *   1. every query keeps its best chunk, so no criterion is crowded out;
 *   2. the remaining slots go to the most similar chunks overall.
 * Without pass 1, criteria whose chunks score lower in absolute terms (e.g. the country
 * list) were dropped entirely once more queries were added. Eval recall caught this.
 */
export async function retrieveForQueries(
  queries: string[],
  deps: { embed: Embedder; store: VectorStore },
  settings: RetrievalSettings,
): Promise<RetrievalResult> {
  if (queries.length === 0) return { queries, chunks: [] };

  const vectors = await deps.embed(queries);
  const perQuery: RetrievedChunk[][] = [];
  const best = new Map<string, RetrievedChunk>();
  for (const vector of vectors) {
    const matches = await deps.store.match(vector, settings.perQueryK, settings.minSimilarity);
    perQuery.push(matches);
    for (const chunk of matches) {
      const seen = best.get(chunk.id);
      if (!seen || chunk.similarity > seen.similarity) best.set(chunk.id, chunk);
    }
  }

  const selected = new Map<string, RetrievedChunk>();
  for (const matches of perQuery) {
    const top = matches.find((m) => !selected.has(m.id));
    if (top && selected.size < settings.maxChunks) selected.set(top.id, best.get(top.id)!);
  }
  const byScore = [...best.values()].sort((a, b) => b.similarity - a.similarity);
  for (const chunk of byScore) {
    if (selected.size >= settings.maxChunks) break;
    if (!selected.has(chunk.id)) selected.set(chunk.id, chunk);
  }

  const chunks = [...selected.values()].sort((a, b) => b.similarity - a.similarity);
  return { queries, chunks };
}
