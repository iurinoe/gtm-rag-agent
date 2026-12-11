import { readFile } from "node:fs/promises";
import { z } from "zod";

/** Outcome label: the score band, or "insufficient" when the agent abstained. */
export const LabelSchema = z.enum(["high", "medium", "low", "insufficient"]);
export type Label = z.infer<typeof LabelSchema>;

/** Eval companies are typed JSON (not CSV strings); missing fields are simply absent. */
const EvalCompanySchema = z.object({
  company_name: z.string().min(1),
  website: z.string().optional(),
  industry: z.string().optional(),
  employee_count: z.number().int().positive().optional(),
  country: z.string().optional(),
  signals: z.string().optional(),
});

export const EvalCaseSchema = z.object({
  id: z.string(),
  /** dev = seen while developing; holdout = never used to tune prompts or code. */
  split: z.enum(["dev", "holdout"]),
  company: EvalCompanySchema,
  expected: z.object({
    /** Every label the knowledge base supports for this company. */
    labels: z.array(LabelSchema).min(1),
    /** Chunk ids needed to judge the case; used for retrieval recall. */
    chunks: z.array(z.string()),
  }),
  rationale: z.string(),
});

export type EvalCase = z.infer<typeof EvalCaseSchema>;

const FileSchema = z.object({ about: z.string(), cases: z.array(EvalCaseSchema).min(15) });

export async function loadCases(path = "evals/cases.json"): Promise<EvalCase[]> {
  const parsed = FileSchema.parse(JSON.parse(await readFile(path, "utf8")));
  const ids = parsed.cases.map((c) => c.id);
  const duplicate = ids.find((id, i) => ids.indexOf(id) !== i);
  if (duplicate) throw new Error(`Duplicate eval case id: ${duplicate}`);
  return parsed.cases;
}
