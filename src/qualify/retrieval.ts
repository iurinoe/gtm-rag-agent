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

export function qualificationQueries(company: Company): string[] {
  const queries: string[] = [];
  if (company.industry) {
    queries.push(`Is a company in ${company.industry} a good fit? Target industries, weak-fit industries and disqualified industries.`);
  }
  if (company.employee_count !== undefined) {
    queries.push(`Company size of ${company.employee_count} employees: sweet spot, minimum size and enterprise threshold.`);
  }
  if (company.country) {
    queries.push(`Selling to a company based in ${company.country}: supported countries and regions outside the core list.`);
  }
  if (company.signals) {
    queries.push(`Buying signals, systems in use and invoice volume: ${company.signals.slice(0, MAX_SIGNAL_CHARS)}`);
  }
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

/** Embeds all queries in one call, searches each, keeps each chunk's best similarity. */
export async function retrieveForQueries(
  queries: string[],
  deps: { embed: Embedder; store: VectorStore },
  settings: RetrievalSettings,
): Promise<RetrievalResult> {
  if (queries.length === 0) return { queries, chunks: [] };

  const vectors = await deps.embed(queries);
  const best = new Map<string, RetrievedChunk>();
  for (const vector of vectors) {
    const matches = await deps.store.match(vector, settings.perQueryK, settings.minSimilarity);
    for (const chunk of matches) {
      const seen = best.get(chunk.id);
      if (!seen || chunk.similarity > seen.similarity) best.set(chunk.id, chunk);
    }
  }

  const chunks = [...best.values()].sort((a, b) => b.similarity - a.similarity).slice(0, settings.maxChunks);
  return { queries, chunks };
}
