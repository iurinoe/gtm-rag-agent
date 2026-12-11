import type { Embedder } from "../llm/openai";
import type { RetrievedChunk, VectorStore } from "./store";

export interface RetrieveOptions {
  k: number;
  minSimilarity: number;
}

/** Embed the query, then ask the store for the k most similar chunks above the threshold. */
export async function retrieve(
  query: string,
  deps: { embed: Embedder; store: VectorStore },
  options: RetrieveOptions,
): Promise<RetrievedChunk[]> {
  const [vector] = await deps.embed([query]);
  if (!vector) throw new Error("Embedder returned no vector for the query.");
  return deps.store.match(vector, options.k, options.minSimilarity);
}
