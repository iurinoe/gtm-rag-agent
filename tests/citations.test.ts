import { describe, expect, it } from "vitest";
import { normalizeForMatch, validateCitations } from "../src/qualify/citations";

const chunks = [
  { id: "icp#company-size-1", content: "- **Sweet spot:** 50 to 1,000 employees.\n- **Finance team:** 3 to 40 people." },
  { id: "pricing#list-prices-1", content: "All prices are per month, billed annually, excluding VAT." },
];

describe("normalizeForMatch", () => {
  it("drops Markdown emphasis, bullets, curly quotes, case and extra spaces", () => {
    expect(normalizeForMatch("- **Sweet spot:**  50 to 1,000\nemployees.")).toBe("sweet spot: 50 to 1,000 employees.");
    expect(normalizeForMatch("“Billed annually…")).toBe("billed annually");
  });
});

describe("validateCitations", () => {
  it("accepts verbatim quotes even without Markdown formatting", () => {
    const { valid, invalid } = validateCitations(
      [
        { chunk_id: "icp#company-size-1", quote: "Sweet spot: 50 to 1,000 employees." },
        { chunk_id: "pricing#list-prices-1", quote: "billed annually, excluding VAT" },
      ],
      chunks,
    );
    expect(valid).toHaveLength(2);
    expect(invalid).toEqual([]);
  });

  it("rejects unknown chunks, paraphrases and trivially short quotes", () => {
    const { valid, invalid } = validateCitations(
      [
        { chunk_id: "icp#made-up-1", quote: "Sweet spot: 50 to 1,000 employees." },
        { chunk_id: "icp#company-size-1", quote: "The ideal size is 50 to 1,000 staff." },
        { chunk_id: "pricing#list-prices-1", quote: "per month" },
      ],
      chunks,
    );
    expect(valid).toEqual([]);
    expect(invalid.map((c) => c.reason)).toEqual(["unknown_chunk", "quote_not_found", "quote_too_short"]);
  });
});
