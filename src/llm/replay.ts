import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import type { Embedder, Generation, JsonGenerator, JsonRequest } from "./openai";

/**
 * Record/replay for demo mode and reproducible runs.
 *
 * Recording wraps the real OpenAI functions and stores every response under a hash of its
 * exact request. Replay serves those responses without network or keys. Any change to a
 * prompt, a chunk or a model name changes the hash, so stale answers are never served:
 * replay fails loudly instead.
 *
 * Vectors are stored as base64 Float32 (about 4x smaller than JSON numbers). The recorder
 * returns the rounded vectors too, so the recorded run and the replayed run see identical
 * numbers and therefore identical retrieval results.
 */

export interface RecordingMeta {
  chatModel: string;
  embeddingModel: string;
  recordedAt: string;
}

export interface RecordingFile {
  meta: RecordingMeta;
  embeddings: Record<string, string>;
  generations: Record<string, Generation>;
}

export class ReplayMissError extends Error {}

const sha256 = (text: string) => createHash("sha256").update(text).digest("hex");

export const embeddingKey = (model: string, text: string) => sha256(`${model}\n${text}`);

export const generationKey = (model: string, req: JsonRequest) =>
  sha256(JSON.stringify({ model, name: req.name, system: req.system, user: req.user }));

export function encodeVector(vector: number[]): string {
  return Buffer.from(new Float32Array(vector).buffer).toString("base64");
}

export function decodeVector(encoded: string): number[] {
  const bytes = Buffer.from(encoded, "base64");
  const copy = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  return Array.from(new Float32Array(copy));
}

export function createRecorder(meta: Omit<RecordingMeta, "recordedAt">) {
  const file: RecordingFile = { meta: { ...meta, recordedAt: new Date().toISOString() }, embeddings: {}, generations: {} };

  return {
    file,

    /**
     * Embeddings are not bit-for-bit deterministic across API calls, so a text embedded
     * twice could get two slightly different vectors. The first vector recorded for a text
     * is reused for every later request, which keeps the recorded run identical to replay.
     */
    wrapEmbedder(embed: Embedder): Embedder {
      return async (texts) => {
        const keys = texts.map((text) => embeddingKey(meta.embeddingModel, text));
        const missing = [...new Set(texts.filter((_, i) => !(keys[i]! in file.embeddings)))];
        if (missing.length > 0) {
          const vectors = await embed(missing);
          missing.forEach((text, i) => {
            file.embeddings[embeddingKey(meta.embeddingModel, text)] = encodeVector(vectors[i]!);
          });
        }
        return keys.map((key) => decodeVector(file.embeddings[key]!));
      };
    },

    wrapGenerator(generate: JsonGenerator): JsonGenerator {
      return async (request) => {
        const generation = await generate(request);
        file.generations[generationKey(meta.chatModel, request)] = generation;
        return generation;
      };
    },

    async save(path: string): Promise<void> {
      // One entry per line keeps git diffs readable.
      const lines = (obj: Record<string, unknown>) =>
        Object.entries(obj)
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)}`)
          .join(",\n");
      const text = `{\n"meta": ${JSON.stringify(file.meta)},\n"embeddings": {\n${lines(file.embeddings)}\n},\n"generations": {\n${lines(file.generations)}\n}\n}\n`;
      await writeFile(path, text);
    },
  };
}

export async function loadReplay(path: string): Promise<{ meta: RecordingMeta; embed: Embedder; generate: JsonGenerator }> {
  let file: RecordingFile;
  try {
    file = JSON.parse(await readFile(path, "utf8")) as RecordingFile;
  } catch {
    throw new Error(`Demo mode needs recorded responses at ${path}. Run "npm run record" once with real keys.`);
  }
  const { meta } = file;

  return {
    meta,
    embed: async (texts) =>
      texts.map((text) => {
        const encoded = file.embeddings[embeddingKey(meta.embeddingModel, text)];
        if (!encoded) throw new ReplayMissError(`No recorded embedding for: ${JSON.stringify(text.slice(0, 80))}`);
        return decodeVector(encoded);
      }),
    generate: async (request) => {
      const generation = file.generations[generationKey(meta.chatModel, request)];
      if (!generation) throw new ReplayMissError(`No recorded "${request.name}" response for this exact prompt.`);
      return generation;
    },
  };
}
