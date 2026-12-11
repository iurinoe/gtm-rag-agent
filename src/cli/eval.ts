// npm run eval -- --label baseline [--runs 3] [--split dev|holdout] [--concurrency 6]
//
// Runs every eval case several times (the model is not deterministic), compares each run's
// label with the labels the knowledge base supports, and writes evals/reports/<label>.{json,md}.
// Demo mode prints the latest saved report instead: evals need real model calls.
import { readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { loadConfig, loadEnvFile } from "../config";
import { createDeps } from "../deps";
import { loadCases } from "../eval/cases";
import { toRunOutcome, type CaseResult } from "../eval/metrics";
import { buildReport, metricsTable, renderMarkdown } from "../eval/report";
import { qualifyCompany } from "../qualify/qualify";
import { mapWithConcurrency } from "../util/pool";
import { runCli } from "./shared";

const REPORTS_DIR = "evals/reports";

runCli(async () => {
  const { values } = parseArgs({
    options: {
      label: { type: "string", default: "latest" },
      runs: { type: "string", default: "3" },
      split: { type: "string" },
      concurrency: { type: "string", default: "6" },
    },
  });

  loadEnvFile();
  if (loadConfig().mode === "demo") return printLatestReport();

  const deps = await createDeps();
  const runsPerCase = Number(values.runs);
  const cases = (await loadCases()).filter((c) => !values.split || c.split === values.split);
  console.log(`Mode: ${deps.label}`);
  console.log(`Evaluating ${cases.length} cases × ${runsPerCase} runs\n`);

  // One job per (case, run), so concurrency spreads across all calls.
  const jobs = cases.flatMap((evalCase) => Array.from({ length: runsPerCase }, () => evalCase));
  const started = Date.now();
  const outcomes = await mapWithConcurrency(jobs, Number(values.concurrency), async (evalCase) => {
    const result = await qualifyCompany(evalCase.company, deps);
    return { id: evalCase.id, outcome: toRunOutcome(evalCase, result) };
  });

  const results: CaseResult[] = cases.map((evalCase) => ({
    case: evalCase,
    runs: outcomes.filter((o) => o.id === evalCase.id).map((o) => o.outcome),
  }));
  for (const { case: c, runs } of results) {
    const mark = runs.every((r) => r.passed) ? "✓" : runs.some((r) => r.passed) ? "~" : "✗";
    console.log(`${mark} ${c.id.padEnd(34)} expected ${c.expected.labels.join("/").padEnd(14)} got ${runs.map((r) => r.label).join(", ")}`);
  }

  const report = buildReport(values.label, results, {
    chatModel: deps.config.OPENAI_CHAT_MODEL,
    embeddingModel: deps.config.OPENAI_EMBEDDING_MODEL,
    runsPerCase,
  });
  const base = join(REPORTS_DIR, values.label);
  await writeFile(`${base}.json`, `${JSON.stringify(report, null, 2)}\n`);
  await writeFile(`${base}.md`, renderMarkdown(report));

  console.log(`\n${metricsTable(report)}\n`);
  console.log(`${((Date.now() - started) / 1000).toFixed(0)}s · wrote ${base}.json and ${base}.md`);
});

async function printLatestReport(): Promise<void> {
  const files = (await readdir(REPORTS_DIR).catch(() => [])).filter((f) => f.endsWith(".md"));
  if (files.length === 0) throw new Error("Evals need real model calls (set OPENAI_API_KEY). No saved report found.");
  const latest = await Promise.all(
    files.map(async (f) => ({ f, createdAt: (JSON.parse(await readFile(join(REPORTS_DIR, f.replace(/\.md$/, ".json")), "utf8")) as { createdAt: string }).createdAt })),
  );
  latest.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  console.log(`Demo mode: evals need real model calls, so this is the latest saved report (${latest[0]!.f}).\n`);
  console.log(await readFile(join(REPORTS_DIR, latest[0]!.f), "utf8"));
}
