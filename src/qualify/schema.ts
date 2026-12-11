import { z } from "zod";
import type { Company } from "../data/companies";

/**
 * Two kinds of schema:
 * - Model schemas: what the LLM must return. Sent to the API as a strict JSON Schema
 *   (Structured Outputs) and validated again with Zod on our side.
 * - Result types: what our code produces after applying business rules.
 */

export const CitationSchema = z.object({
  chunk_id: z.string().describe("Id of the knowledge excerpt, exactly as given in brackets."),
  quote: z.string().describe("Text copied word for word from that excerpt. No paraphrasing."),
});

export const QualificationModelSchema = z.object({
  enough_evidence: z
    .boolean()
    .describe("False if the excerpts or the company data are not enough to judge the fit."),
  score: z.number().int().min(0).max(100).nullable().describe("Fit score 0-100, or null when enough_evidence is false."),
  hard_disqualifier: z
    .string()
    .nullable()
    .describe("The hard disqualifier that applies, in a few words, or null if none applies."),
  soft_disqualifiers: z
    .array(z.string())
    .describe("Every soft disqualifier from the excerpts that applies, in a few words each. Empty if none."),
  reasoning: z.string().describe("2-4 sentences explaining the score using the company's facts and the cited criteria."),
  missing_data: z.array(z.string()).describe("Facts that would be needed for a confident judgment."),
  citations: z.array(CitationSchema).describe("Evidence for the reasoning, one per key point."),
});

export const EmailModelSchema = z.object({
  subject: z.string().describe("Short subject line, no clickbait."),
  body: z.string().describe("Plain-text email body, under 120 words."),
  citations: z.array(CitationSchema).describe("Excerpts the email relies on."),
});

export type Citation = z.infer<typeof CitationSchema>;
export type QualificationModelOutput = z.infer<typeof QualificationModelSchema>;
export type EmailModelOutput = z.infer<typeof EmailModelSchema>;

export type Status = "qualified" | "disqualified" | "insufficient_evidence";
export type Band = "high" | "medium" | "low";

/** Score bands used for reporting and evals. */
export function bandFor(score: number): Band {
  if (score >= 70) return "high";
  if (score >= 40) return "medium";
  return "low";
}

/** Business rules live in code, not in the prompt only. */
export const RULES = {
  /** Below this score the company is not worth active outreach. */
  qualifiedMinScore: 40,
  /** A hard disqualifier caps the score here, whatever the model said. */
  hardDisqualifierMaxScore: 20,
  /** A soft disqualifier means nurture, not outreach: the score stays below qualifiedMinScore. */
  softDisqualifierMaxScore: 39,
  /** Quotes shorter than this are too vague to count as evidence. */
  minQuoteChars: 12,
  emailMaxWords: 120,
} as const;

export interface InvalidCitation extends Citation {
  reason: "unknown_chunk" | "quote_not_found" | "quote_too_short";
}

export interface EmailDraft {
  subject: string;
  body: string;
  citations: Citation[];
  word_count: number;
}

export interface QualificationResult {
  company: Company;
  status: Status;
  score: number | null;
  band: Band | null;
  hard_disqualifier: string | null;
  soft_disqualifiers: string[];
  reasoning: string;
  missing_data: string[];
  citations: Citation[];
  /** Null unless status is "qualified". Never sent anywhere. */
  email: EmailDraft | null;
  retrieval: {
    queries: string[];
    chunks: { id: string; similarity: number }[];
  };
  checks: {
    /** Did the first model response pass the schema? (eval metric) */
    json_valid_first_try: boolean | null;
    json_attempts: number;
    invalid_citations: InvalidCitation[];
    email_invalid_citations: InvalidCitation[];
    possible_prompt_injection: boolean;
    /** Every rule our code applied on top of the model's answer. */
    notes: string[];
  };
  usage: { input_tokens: number; output_tokens: number };
}
