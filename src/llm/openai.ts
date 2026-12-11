import OpenAI from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import type { z } from "zod";
import { EMBEDDING_DIMENSIONS } from "../config";

/** Turns texts into vectors. A plain function type, so tests can pass a fake. */
export type Embedder = (texts: string[]) => Promise<number[][]>;

/** One structured-output request: instructions, input, and the schema the answer must follow. */
export interface JsonRequest {
  /** Schema name sent to the API; also part of the recording key. */
  name: string;
  schema: z.ZodType;
  system: string;
  user: string;
}

export interface Usage {
  input_tokens: number;
  output_tokens: number;
}

/** Raw model text plus token usage. Parsing and validation happen in the caller. */
export interface Generation {
  text: string;
  usage: Usage;
}

export type JsonGenerator = (request: JsonRequest) => Promise<Generation>;

/**
 * Responses API with Structured Outputs: the Zod schema is converted to a strict JSON Schema,
 * so the model is constrained to it. We still validate the result with Zod, because the
 * model can refuse, get cut off, or return values the JSON Schema cannot express.
 */
export function createOpenAIGenerator(apiKey: string, model: string): JsonGenerator {
  const client = new OpenAI({ apiKey });

  return async ({ name, schema, system, user }) => {
    const response = await client.responses.create({
      model,
      input: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
      text: { format: zodTextFormat(schema, name) },
    });
    return {
      text: response.output_text,
      usage: {
        input_tokens: response.usage?.input_tokens ?? 0,
        output_tokens: response.usage?.output_tokens ?? 0,
      },
    };
  };
}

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
