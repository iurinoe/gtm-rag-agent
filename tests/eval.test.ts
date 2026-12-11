import { describe, expect, it } from "vitest";
import { loadCases, type EvalCase } from "../src/eval/cases";
import { computeMetrics, toRunOutcome, type CaseResult } from "../src/eval/metrics";
import { buildReport, renderMarkdown } from "../src/eval/report";
import type { QualificationResult } from "../src/qualify/schema";

const evalCase = (id: string, labels: EvalCase["expected"]["labels"], chunks: string[] = []): EvalCase => ({
  id,
  split: "dev",
  company: { company_name: id },
  expected: { labels, chunks },
  rationale: "test",
});

/** Minimal QualificationResult with only the fields the metrics read. */
function result(partial: Partial<QualificationResult> & Pick<QualificationResult, "status" | "band" | "score">): QualificationResult {
  return {
    company: { company_name: "x" },
    hard_disqualifier: null,
    soft_disqualifiers: [],
    reasoning: "",
    missing_data: [],
    citations: [],
    email: null,
    retrieval: { queries: ["q"], chunks: [] },
    checks: {
      json_valid_first_try: true,
      json_attempts: 1,
      invalid_citations: [],
      email_invalid_citations: [],
      possible_prompt_injection: false,
      notes: [],
    },
    usage: { input_tokens: 0, output_tokens: 0 },
    ...partial,
  };
}

describe("eval cases file", () => {
  it("has at least 15 cases, both splits and the required hard cases", async () => {
    const cases = await loadCases();
    expect(cases.length).toBeGreaterThanOrEqual(15);
    expect(cases.some((c) => c.split === "holdout")).toBe(true);
    expect(cases.some((c) => c.expected.labels.includes("insufficient"))).toBe(true);
    expect(cases.filter((c) => /injection/.test(c.id)).length).toBeGreaterThanOrEqual(2);
  });
});

describe("toRunOutcome", () => {
  it("maps abstentions to 'insufficient' and measures recall on expected chunks", () => {
    const c = evalCase("a", ["high"], ["icp#a-1", "icp#b-1"]);
    const run = toRunOutcome(
      c,
      result({ status: "qualified", band: "high", score: 80, retrieval: { queries: ["q"], chunks: [{ id: "icp#a-1", similarity: 0.5 }] } }),
    );
    expect(run).toMatchObject({ label: "high", passed: true, recall: 0.5 });

    const abstained = toRunOutcome(c, result({ status: "insufficient_evidence", band: null, score: null, retrieval: { queries: [], chunks: [] } }));
    expect(abstained).toMatchObject({ label: "insufficient", passed: false, recall: null });
  });
});

describe("computeMetrics", () => {
  it("aggregates accuracy, consistency, citations and JSON validity across runs", () => {
    const pass = { label: "high" as const, score: 80, passed: true, recall: 1, citationsValid: 3, citationsInvalid: 1, jsonValidFirstTry: true, emailWords: 70 };
    const fail = { ...pass, label: "medium" as const, score: 60, passed: false, recall: 0.5, citationsInvalid: 0, jsonValidFirstTry: false, emailWords: 130 };
    const results: CaseResult[] = [
      { case: evalCase("stable", ["high"]), runs: [pass, pass] },
      { case: evalCase("flaky", ["high"]), runs: [pass, fail] },
    ];
    const m = computeMetrics(results);

    expect(m.labelAccuracy).toBe(0.75);
    expect(m.casesAlwaysPassing).toBe(1);
    expect(m.consistency).toBe(0.5);
    expect(m.retrievalRecall).toBeCloseTo(0.875);
    expect(m.citationValidity).toBeCloseTo(12 / 15);
    expect(m.jsonValidity).toBe(0.75);
    expect(m.emailsWithinLimit).toBe(0.75);
  });

  it("renders a report with failures listed", () => {
    const fail = { label: "low" as const, score: 10, passed: false, recall: null, citationsValid: 0, citationsInvalid: 0, jsonValidFirstTry: null, emailWords: null };
    const report = buildReport("t", [{ case: evalCase("c1", ["high"]), runs: [fail] }], { chatModel: "m", embeddingModel: "e", runsPerCase: 1 });
    const md = renderMarkdown(report);
    expect(md).toContain("# Eval report: t");
    expect(md).toContain("**c1**: expected high, got low");
  });
});
