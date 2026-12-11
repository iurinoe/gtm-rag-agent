import { describe, expect, it } from "vitest";
import { chunkMarkdown, embeddingText, slugify } from "../src/rag/chunk";
import { loadKnowledgeChunks } from "../src/rag/knowledge";

const sample = `# Pricing

> Fictional note for humans.

Intro paragraph before any section.

## List prices

Starter costs EUR 790.

Growth costs EUR 2,400.

## Discounts

Two-year commitment: 10% off.
`;

describe("slugify", () => {
  it("lowercases, strips accents and punctuation", () => {
    expect(slugify("Maré Azul: Payouts & Fees!")).toBe("mare-azul-payouts-fees");
  });
});

describe("chunkMarkdown", () => {
  const chunks = chunkMarkdown("pricing", sample);

  it("splits on H2 headings and keeps intro text under the title", () => {
    expect(chunks.map((c) => c.id)).toEqual(["pricing#pricing-1", "pricing#list-prices-1", "pricing#discounts-1"]);
    expect(chunks[0]!.heading).toBe("Pricing");
  });

  it("drops blockquotes and the H1 line from content", () => {
    expect(chunks.every((c) => !c.content.includes("Fictional note"))).toBe(true);
    expect(chunks.every((c) => !c.content.startsWith("#"))).toBe(true);
  });

  it("keeps paragraphs of a section together when they fit", () => {
    expect(chunks[1]!.content).toBe("Starter costs EUR 790.\n\nGrowth costs EUR 2,400.");
  });

  it("splits long sections with one paragraph of overlap", () => {
    const para = (n: number) => `Paragraph ${n} ` + "x".repeat(80);
    const md = `# Doc\n\n## Long\n\n${[1, 2, 3, 4].map(para).join("\n\n")}`;
    const parts = chunkMarkdown("doc", md, { maxChars: 200 });

    expect(parts.length).toBeGreaterThan(1);
    expect(parts.every((c) => c.content.length <= 200)).toBe(true);
    // The last paragraph of chunk 1 is the first paragraph of chunk 2.
    const lastOfFirst = parts[0]!.content.split("\n\n").at(-1);
    expect(parts[1]!.content.startsWith(lastOfFirst!)).toBe(true);
    expect(parts.map((c) => c.id)).toEqual(parts.map((_, i) => `doc#long-${i + 1}`));
  });

  it("gives unique ids to repeated headings", () => {
    const md = "# D\n\n## Notes\n\nA\n\n## Notes\n\nB";
    expect(chunkMarkdown("d", md).map((c) => c.id)).toEqual(["d#notes-1", "d#notes-2"]);
  });

  it("prefixes the embedding text with title and heading", () => {
    expect(embeddingText(chunks[2]!)).toBe("Pricing > Discounts\n\nTwo-year commitment: 10% off.");
  });
});

describe("knowledge base", () => {
  it("chunks every document with unique ids and non-empty content", async () => {
    const chunks = await loadKnowledgeChunks("knowledge");
    const ids = chunks.map((c) => c.id);

    expect(new Set(chunks.map((c) => c.doc)).size).toBeGreaterThanOrEqual(8);
    expect(new Set(ids).size).toBe(ids.length);
    expect(chunks.every((c) => c.content.trim().length > 0)).toBe(true);
    expect(chunks.every((c) => c.content.length <= 1200)).toBe(true);
  });
});
