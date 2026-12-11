import { createHash } from "node:crypto";
import { embeddingText, type Chunk } from "./chunk";
import type { Embedder } from "../llm/openai";
import type { StoredChunk, VectorStore } from "./store";

export interface IngestPlan {
  toEmbed: Chunk[];
  unchanged: Chunk[];
  toDelete: string[];
}

export interface IngestResult {
  embedded: number;
  unchanged: number;
  deleted: number;
}

/** The hash covers the model too: switching embedding models forces a re-embed. */
export function contentHash(chunk: Chunk, embeddingModel: string): string {
  return createHash("sha256").update(`${embeddingModel}\n${embeddingText(chunk)}`).digest("hex");
}

/**
 * Pure diff between the chunks on disk and what is already stored.
 * Re-running ingest only pays for chunks that changed.
 */
export function planIngest(chunks: Chunk[], existing: Map<string, string>, embeddingModel: string): IngestPlan {
  const toEmbed: Chunk[] = [];
  const unchanged: Chunk[] = [];
  for (const chunk of chunks) {
    if (existing.get(chunk.id) === contentHash(chunk, embeddingModel)) unchanged.push(chunk);
    else toEmbed.push(chunk);
  }
  const currentIds = new Set(chunks.map((c) => c.id));
  const toDelete = [...existing.keys()].filter((id) => !currentIds.has(id));
  return { toEmbed, unchanged, toDelete };
}

export async function runIngest(
  chunks: Chunk[],
  deps: { embed: Embedder; store: VectorStore; embeddingModel: string },
): Promise<IngestResult> {
  const ids = chunks.map((c) => c.id);
  const duplicate = ids.find((id, i) => ids.indexOf(id) !== i);
  if (duplicate) throw new Error(`Duplicate chunk id: ${duplicate}`);

  const existing = await deps.store.existingHashes();
  const plan = planIngest(chunks, existing, deps.embeddingModel);

  if (plan.toEmbed.length > 0) {
    const vectors = await deps.embed(plan.toEmbed.map(embeddingText));
    const rows: StoredChunk[] = plan.toEmbed.map((chunk, i) => ({
      id: chunk.id,
      doc: chunk.doc,
      heading: chunk.heading,
      content: chunk.content,
      content_hash: contentHash(chunk, deps.embeddingModel),
      embedding: vectors[i]!,
    }));
    await deps.store.upsert(rows);
  }
  await deps.store.remove(plan.toDelete);

  return { embedded: plan.toEmbed.length, unchanged: plan.unchanged.length, deleted: plan.toDelete.length };
}
