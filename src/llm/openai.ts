import OpenAI from "openai";
import { EMBEDDING_DIMENSIONS } from "../config";

/** Turns texts into vectors. A plain function type, so tests can pass a fake. */
export type Embedder = (texts: string[]) => Promise<number[][]>;

/** The embeddings endpoint accepts many inputs per request; batching keeps requests small. */
const EMBED_BATCH_SIZE = 64;

export function createOpenAIEmbedder(apiKey: string, model: string): Embedder {
  const client = new OpenAI({ apiKey });

  return async (texts) => {
    const vectors: number[][] = [];
    for (let i = 0; i < texts.length; i += EMBED_BATCH_SIZE) {
      const batch = texts.slice(i, i + EMBED_BATCH_SIZE);
      const response = await client.embeddings.create({ model, input: batch });
      // The API returns one item per input with its index; sort to be safe.
      const ordered = [...response.data].sort((a, b) => a.index - b.index);
      for (const item of ordered) {
        if (item.embedding.length !== EMBEDDING_DIMENSIONS) {
          throw new Error(
            `Model ${model} returned ${item.embedding.length} dimensions; the database expects ${EMBEDDING_DIMENSIONS}.`,
          );
        }
        vectors.push(item.embedding);
      }
    }
    return vectors;
  };
}
