import { describe, expect, it, vi } from "vitest";
import { chunkMarkdown } from "../src/rag/chunk";
import { planIngest, runIngest } from "../src/rag/ingest";
import { createMemoryStore } from "../src/rag/store";
import { retrieve } from "../src/rag/retrieve";
import type { Embedder } from "../src/llm/openai";

const MODEL = "test-embedding";

/** Deterministic fake: a 3-dim vector from keyword counts. Enough to test the plumbing. */
const fakeEmbed: Embedder = async (texts) =>
  texts.map((t) => {
    const s = t.toLowerCase();
    return [
      (s.match(/price|eur|cost/g)?.length ?? 0) + 0.01,
      (s.match(/employee|size|small/g)?.length ?? 0) + 0.01,
      (s.match(/security|gdpr|encrypt/g)?.length ?? 0) + 0.01,
    ];
  });

const v1 = `# KB

## Pricing

Starter costs EUR 790 per month.

## Size

We sell to companies with 50 to 1,000 employees; too small companies are excluded.
`;

describe("ingest", () => {
  it("embeds everything on the first run and nothing on a re-run", async () => {
    const store = createMemoryStore();
    const embed = vi.fn(fakeEmbed);
    const chunks = chunkMarkdown("kb", v1);

    const first = await runIngest(chunks, { embed, store, embeddingModel: MODEL });
    expect(first).toEqual({ embedded: 2, unchanged: 0, deleted: 0 });

    const second = await runIngest(chunks, { embed, store, embeddingModel: MODEL });
    expect(second).toEqual({ embedded: 0, unchanged: 2, deleted: 0 });
    expect(embed).toHaveBeenCalledTimes(1);
  });

  it("re-embeds changed chunks and deletes removed ones", async () => {
    const store = createMemoryStore();
    await runIngest(chunkMarkdown("kb", v1), { embed: fakeEmbed, store, embeddingModel: MODEL });

    const v2 = "# KB\n\n## Pricing\n\nStarter costs EUR 890 per month.\n";
    const result = await runIngest(chunkMarkdown("kb", v2), { embed: fakeEmbed, store, embeddingModel: MODEL });

    expect(result).toEqual({ embedded: 1, unchanged: 0, deleted: 1 });
    expect([...store.rows.keys()]).toEqual(["kb#pricing-1"]);
    expect(store.rows.get("kb#pricing-1")!.content).toContain("890");
  });

  it("re-embeds everything when the embedding model changes", () => {
    const chunks = chunkMarkdown("kb", v1);
    const existing = new Map(chunks.map((c) => [c.id, "hash-from-another-model"]));
    expect(planIngest(chunks, existing, MODEL).toEmbed).toHaveLength(2);
  });

  it("retrieves the right chunk for a question after ingest", async () => {
    const store = createMemoryStore();
    await runIngest(chunkMarkdown("kb", v1), { embed: fakeEmbed, store, embeddingModel: MODEL });

    const results = await retrieve("Do you sell to small companies by employee size?", { embed: fakeEmbed, store }, {
      k: 1,
      minSimilarity: 0,
    });
    expect(results[0]!.id).toBe("kb#size-1");
  });
});
