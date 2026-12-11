import { describe, expect, it } from "vitest";
import { cosineSimilarity, createMemoryStore, type StoredChunk } from "../src/rag/store";

const row = (id: string, embedding: number[]): StoredChunk => ({
  id,
  doc: id.split("#")[0]!,
  heading: "h",
  content: `content of ${id}`,
  content_hash: "x",
  embedding,
});

describe("cosineSimilarity", () => {
  it("is 1 for same direction, 0 for orthogonal, -1 for opposite", () => {
    expect(cosineSimilarity([1, 2], [2, 4])).toBeCloseTo(1);
    expect(cosineSimilarity([1, 0], [0, 1])).toBeCloseTo(0);
    expect(cosineSimilarity([1, 0], [-1, 0])).toBeCloseTo(-1);
  });

  it("returns 0 for a zero vector instead of NaN", () => {
    expect(cosineSimilarity([0, 0], [1, 1])).toBe(0);
  });

  it("rejects vectors of different lengths", () => {
    expect(() => cosineSimilarity([1], [1, 2])).toThrow(/mismatch/);
  });
});

describe("memory store match", () => {
  const store = createMemoryStore([
    row("icp#size-1", [1, 0, 0]),
    row("pricing#plans-1", [0.8, 0.6, 0]),
    row("security#data-1", [0, 0, 1]),
  ]);

  it("orders by similarity and applies top-k", async () => {
    const results = await store.match([1, 0, 0], 2, -1);
    expect(results.map((r) => r.id)).toEqual(["icp#size-1", "pricing#plans-1"]);
    expect(results[0]!.similarity).toBeCloseTo(1);
  });

  it("drops chunks below the minimum similarity", async () => {
    const results = await store.match([1, 0, 0], 10, 0.5);
    expect(results.map((r) => r.id)).toEqual(["icp#size-1", "pricing#plans-1"]);
  });
});
