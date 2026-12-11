import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { toCsv } from "../data/csv";
import type { QualificationResult } from "../qualify/schema";

/** Flat columns for spreadsheets and CRM imports. The JSON file keeps everything. */
const CSV_COLUMNS = [
  "company_name",
  "website",
  "status",
  "score",
  "band",
  "hard_disqualifier",
  "reasoning",
  "citation_ids",
  "missing_data",
  "email_subject",
  "email_body",
  "flags",
];

export function toCsvRow(r: QualificationResult): Record<string, unknown> {
  const flags = [
    r.checks.possible_prompt_injection ? "possible_prompt_injection" : "",
    r.checks.invalid_citations.length > 0 ? `invalid_citations:${r.checks.invalid_citations.length}` : "",
  ].filter(Boolean);
  return {
    company_name: r.company.company_name,
    website: r.company.website,
    status: r.status,
    score: r.score,
    band: r.band,
    hard_disqualifier: r.hard_disqualifier,
    reasoning: r.reasoning,
    citation_ids: [...new Set(r.citations.map((c) => c.chunk_id))].join(" "),
    missing_data: r.missing_data.join("; "),
    email_subject: r.email?.subject,
    email_body: r.email?.body,
    flags: flags.join(" "),
  };
}

export async function writeResults(results: QualificationResult[], dir = "out"): Promise<{ json: string; csv: string }> {
  await mkdir(dir, { recursive: true });
  const json = join(dir, "results.json");
  const csv = join(dir, "results.csv");
  await writeFile(json, `${JSON.stringify(results, null, 2)}\n`);
  await writeFile(csv, toCsv(CSV_COLUMNS, results.map(toCsvRow)));
  return { json, csv };
}
