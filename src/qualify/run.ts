import type { Company } from "../data/companies";
import { mapWithConcurrency } from "../util/pool";
import { qualifyCompany, type QualifyDeps } from "./qualify";
import type { QualificationResult } from "./schema";

/** Qualifies a list of companies with bounded concurrency; prints one line per company. */
export async function qualifyAll(
  companies: Company[],
  deps: QualifyDeps,
  options: { concurrency: number; log?: (line: string) => void },
): Promise<QualificationResult[]> {
  const log = options.log ?? (() => {});
  return mapWithConcurrency(companies, options.concurrency, async (company) => {
    const result = await qualifyCompany(company, deps);
    log(summaryLine(result));
    return result;
  });
}

export function summaryLine(r: QualificationResult): string {
  const score = r.score === null ? "  -" : String(r.score).padStart(3);
  const band = r.band ? `(${r.band})` : "";
  const extras = [
    `${r.citations.length} citations`,
    r.email ? "email drafted" : "",
    r.checks.possible_prompt_injection ? "⚠ injection flagged" : "",
    r.checks.invalid_citations.length > 0 ? `${r.checks.invalid_citations.length} invalid citations dropped` : "",
  ].filter(Boolean);
  return `${r.company.company_name.padEnd(32)} ${r.status.padEnd(22)} ${score} ${band.padEnd(8)} ${extras.join(" · ")}`;
}
