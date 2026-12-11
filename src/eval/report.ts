import { computeMetrics, type CaseResult, type Metrics } from "./metrics";

export interface EvalReport {
  label: string;
  createdAt: string;
  chatModel: string;
  embeddingModel: string;
  runsPerCase: number;
  metrics: { all: Metrics; dev: Metrics; holdout: Metrics };
  cases: CaseResult[];
}

export function buildReport(
  label: string,
  results: CaseResult[],
  meta: { chatModel: string; embeddingModel: string; runsPerCase: number },
): EvalReport {
  return {
    label,
    createdAt: new Date().toISOString(),
    ...meta,
    metrics: {
      all: computeMetrics(results),
      dev: computeMetrics(results.filter((r) => r.case.split === "dev")),
      holdout: computeMetrics(results.filter((r) => r.case.split === "holdout")),
    },
    cases: results,
  };
}

const pct = (x: number | null) => (x === null ? "n/a" : `${(x * 100).toFixed(0)}%`);

export function metricsTable(report: EvalReport): string {
  const { all, dev, holdout } = report.metrics;
  const row = (name: string, f: (m: Metrics) => string) => `| ${name} | ${f(all)} | ${f(dev)} | ${f(holdout)} |`;
  return [
    "| Metric | All | Dev | Holdout |",
    "|---|---|---|---|",
    row("Label accuracy (runs)", (m) => pct(m.labelAccuracy)),
    row("Cases passing every run", (m) => `${m.casesAlwaysPassing}/${m.cases}`),
    row("Retrieval recall (expected chunks sent to the model)", (m) => pct(m.retrievalRecall)),
    row("Citation validity", (m) => pct(m.citationValidity)),
    row("JSON valid on first try", (m) => pct(m.jsonValidity)),
    row("Consistency (same label every run)", (m) => pct(m.consistency)),
    row("Emails ≤ 120 words", (m) => pct(m.emailsWithinLimit)),
  ].join("\n");
}

export function renderMarkdown(report: EvalReport): string {
  const caseRows = report.cases.map(({ case: c, runs }) => {
    const labels = runs.map((r) => r.label).join(", ");
    const scores = runs.map((r) => (r.score === null ? "-" : String(r.score))).join(", ");
    const passed = runs.filter((r) => r.passed).length;
    const recall = runs[0]?.recall === null || runs[0] === undefined ? "n/a" : pct(runs[0].recall);
    return `| ${c.id} | ${c.split} | ${c.expected.labels.join(" / ")} | ${labels} | ${scores} | ${passed}/${runs.length} | ${recall} |`;
  });

  const failures = report.cases
    .filter(({ runs }) => runs.some((r) => !r.passed))
    .map(({ case: c, runs }) => `- **${c.id}**: expected ${c.expected.labels.join(" or ")}, got ${runs.map((r) => r.label).join(", ")}. KB: ${c.rationale}`);

  return [
    `# Eval report: ${report.label}`,
    "",
    `${report.createdAt.slice(0, 16).replace("T", " ")} UTC · ${report.chatModel} · ${report.embeddingModel} · ${report.cases.length} cases × ${report.runsPerCase} runs`,
    "",
    metricsTable(report),
    "",
    "## Cases",
    "",
    "| Case | Split | Expected | Labels per run | Scores | Passed | Recall |",
    "|---|---|---|---|---|---|---|",
    ...caseRows,
    "",
    "## Failures",
    "",
    ...(failures.length > 0 ? failures : ["None."]),
    "",
  ].join("\n");
}
