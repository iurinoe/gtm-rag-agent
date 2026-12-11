import type { QualificationResult } from "../qualify/schema";
import type { EvalCase, Label } from "./cases";

/** What we keep from one qualification run of one case. */
export interface RunOutcome {
  label: Label;
  score: number | null;
  passed: boolean;
  /** Share of expected chunks that were retrieved; null when retrieval did not run. */
  recall: number | null;
  citationsValid: number;
  citationsInvalid: number;
  /** null when the model was not called (abstained in code). */
  jsonValidFirstTry: boolean | null;
  emailWords: number | null;
}

export interface CaseResult {
  case: EvalCase;
  runs: RunOutcome[];
}

export interface Metrics {
  cases: number;
  runs: number;
  /** Runs whose label is one the knowledge base supports. */
  labelAccuracy: number;
  /** Cases that passed in every run. */
  casesAlwaysPassing: number;
  /** Mean share of expected chunks among the chunks sent to the model. */
  retrievalRecall: number | null;
  /** Verified citations / all citations (qualification + email). */
  citationValidity: number | null;
  /** Model responses that passed the schema on the first try. */
  jsonValidity: number | null;
  /** Cases where every run produced the same label. */
  consistency: number;
  /** Emails within the 120-word limit. */
  emailsWithinLimit: number | null;
}

export function labelOf(result: QualificationResult): Label {
  return result.status === "insufficient_evidence" || result.band === null ? "insufficient" : result.band;
}

export function toRunOutcome(evalCase: EvalCase, result: QualificationResult): RunOutcome {
  const label = labelOf(result);
  const retrievedIds = new Set(result.retrieval.chunks.map((c) => c.id));
  const expectedChunks = evalCase.expected.chunks;
  const retrievalRan = result.retrieval.queries.length > 0;
  const recall =
    retrievalRan && expectedChunks.length > 0
      ? expectedChunks.filter((id) => retrievedIds.has(id)).length / expectedChunks.length
      : null;

  return {
    label,
    score: result.score,
    passed: evalCase.expected.labels.includes(label),
    recall,
    citationsValid: result.citations.length + (result.email?.citations.length ?? 0),
    citationsInvalid: result.checks.invalid_citations.length + result.checks.email_invalid_citations.length,
    jsonValidFirstTry: result.checks.json_valid_first_try,
    emailWords: result.email?.word_count ?? null,
  };
}

const ratio = (num: number, den: number): number | null => (den === 0 ? null : num / den);
const mean = (xs: number[]): number | null => (xs.length === 0 ? null : xs.reduce((a, b) => a + b, 0) / xs.length);

export function computeMetrics(results: CaseResult[]): Metrics {
  const runs = results.flatMap((r) => r.runs);
  const json = runs.filter((r) => r.jsonValidFirstTry !== null);
  const citations = runs.reduce((n, r) => n + r.citationsValid + r.citationsInvalid, 0);
  const emails = runs.filter((r) => r.emailWords !== null);

  return {
    cases: results.length,
    runs: runs.length,
    labelAccuracy: ratio(runs.filter((r) => r.passed).length, runs.length) ?? 0,
    casesAlwaysPassing: results.filter((r) => r.runs.every((run) => run.passed)).length,
    retrievalRecall: mean(runs.flatMap((r) => (r.recall === null ? [] : [r.recall]))),
    citationValidity: ratio(runs.reduce((n, r) => n + r.citationsValid, 0), citations),
    jsonValidity: ratio(json.filter((r) => r.jsonValidFirstTry).length, json.length),
    consistency: ratio(results.filter((r) => new Set(r.runs.map((run) => run.label)).size === 1).length, results.length) ?? 0,
    emailsWithinLimit: ratio(emails.filter((r) => r.emailWords! <= 120).length, emails.length),
  };
}
