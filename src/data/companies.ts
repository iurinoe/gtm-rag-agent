import { readFile } from "node:fs/promises";
import { z } from "zod";
import { csvToRecords } from "./csv";

/** Empty cells become undefined, so "missing" has one representation. */
const optionalText = z
  .string()
  .transform((v) => (v.trim() !== "" ? v.trim() : undefined))
  .optional();

const optionalCount = z
  .string()
  .transform((v) => (v.trim() !== "" ? Number(v.replace(/[,_\s]/g, "")) : undefined))
  .pipe(z.number().int().positive().optional())
  .optional();

/** Same columns for our CSV and for a Clay table export (see normalizeHeader). */
export const CompanySchema = z.object({
  company_name: z.string().trim().min(1, "company_name is required"),
  website: optionalText,
  industry: optionalText,
  employee_count: optionalCount,
  country: optionalText,
  signals: optionalText,
});

export type Company = z.output<typeof CompanySchema>;

/** Fields the knowledge base says we must not guess (see knowledge/disqualification.md). */
export const KEY_FIELDS = ["industry", "employee_count", "country"] as const;

export function missingKeyFields(company: Company): string[] {
  return KEY_FIELDS.filter((field) => company[field] === undefined);
}

export interface LoadResult {
  companies: Company[];
  /** Invalid rows are reported and skipped instead of stopping the whole run. */
  errors: { row: number; message: string }[];
}

/**
 * "Company Name", "company-name" and "company_name" all map to company_name.
 * A Clay export keeps the table's column names, so a table whose columns were
 * renamed for display still loads.
 */
export function normalizeHeader(header: string): string {
  return header.trim().toLowerCase().replace(/[\s-]+/g, "_");
}

export function parseCompanies(csvText: string): LoadResult {
  const companies: Company[] = [];
  const errors: LoadResult["errors"] = [];
  csvToRecords(csvText).forEach((raw, i) => {
    const record = Object.fromEntries(Object.entries(raw).map(([k, v]) => [normalizeHeader(k), v]));
    const parsed = CompanySchema.safeParse(record);
    if (parsed.success) companies.push(parsed.data);
    // +2: header is line 1, data starts at line 2.
    else errors.push({ row: i + 2, message: parsed.error.issues.map((e) => `${e.path.join(".")}: ${e.message}`).join("; ") });
  });
  return { companies, errors };
}

export async function loadCompanies(path: string): Promise<LoadResult> {
  return parseCompanies(await readFile(path, "utf8"));
}
