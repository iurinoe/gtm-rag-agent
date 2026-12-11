import { missingKeyFields, type Company } from "../data/companies";
import type { Embedder, JsonGenerator, Usage } from "../llm/openai";
import { generateValidated } from "../llm/structured";
import type { VectorStore } from "../rag/store";
import { validateCitations } from "./citations";
import { EMAIL_SYSTEM, emailUserPrompt, looksLikePromptInjection, QUALIFICATION_SYSTEM, qualificationUserPrompt } from "./prompts";
import { emailQueries, qualificationQueries, retrieveForQueries, type RetrievalSettings } from "./retrieval";
import {
  bandFor,
  EmailModelSchema,
  QualificationModelSchema,
  RULES,
  type EmailDraft,
  type QualificationResult,
} from "./schema";

export interface QualifyDeps {
  embed: Embedder;
  store: VectorStore;
  generate: JsonGenerator;
  retrieval: RetrievalSettings;
  /** Date the judgment is made (YYYY-MM-DD), for time-dependent rules. */
  asOf: string;
}

/**
 * Pipeline for one company:
 *   1. Code checks: missing key fields -> "insufficient_evidence" without calling the model.
 *   2. Retrieve chunks per criterion. Nothing above the threshold -> "insufficient_evidence".
 *   3. Model returns a structured judgment; Zod validates it (one retry).
 *   4. Code verifies citations and applies business rules (caps, thresholds, abstain).
 *   5. Only "qualified" companies get an email draft, from a separate retrieval.
 */
export async function qualifyCompany(company: Company, deps: QualifyDeps): Promise<QualificationResult> {
  const usage: Usage = { input_tokens: 0, output_tokens: 0 };
  const notes: string[] = [];
  const result: QualificationResult = {
    company,
    status: "insufficient_evidence",
    score: null,
    band: null,
    hard_disqualifier: null,
    soft_disqualifiers: [],
    reasoning: "",
    missing_data: [],
    citations: [],
    email: null,
    retrieval: { queries: [], chunks: [] },
    checks: {
      json_valid_first_try: null,
      json_attempts: 0,
      invalid_citations: [],
      email_invalid_citations: [],
      possible_prompt_injection: looksLikePromptInjection(company),
      notes,
    },
    usage,
  };

  // 1. Do not guess missing key facts (knowledge/disqualification.md, "Missing information").
  const missing = missingKeyFields(company);
  if (missing.length > 0) {
    result.missing_data = missing;
    result.reasoning = `Key company data is missing (${missing.join(", ")}), so the fit cannot be judged without more research.`;
    notes.push("abstained in code: missing key fields, model not called");
    return result;
  }

  // 2. Retrieve evidence.
  const retrieved = await retrieveForQueries(qualificationQueries(company), deps, deps.retrieval);
  result.retrieval = { queries: retrieved.queries, chunks: retrieved.chunks.map(({ id, similarity }) => ({ id, similarity })) };
  if (retrieved.chunks.length === 0) {
    result.reasoning = "No knowledge-base excerpt was similar enough to judge this company.";
    notes.push("abstained in code: no chunks above the similarity threshold");
    return result;
  }

  // 3. Structured judgment.
  const judged = await generateValidated(deps.generate, {
    name: "qualification",
    schema: QualificationModelSchema,
    system: QUALIFICATION_SYSTEM,
    user: qualificationUserPrompt(company, retrieved.chunks, deps.asOf),
  });
  addUsage(usage, judged.usage);
  result.checks.json_valid_first_try = judged.validFirstTry;
  result.checks.json_attempts = judged.attempts;
  if (!judged.data) {
    result.reasoning = "The model did not return a valid answer.";
    notes.push(`abstained in code: invalid model output after ${judged.attempts} attempts (${judged.errors.at(-1)})`);
    return result;
  }

  const answer = judged.data;
  result.reasoning = answer.reasoning;
  result.missing_data = answer.missing_data;

  // 4a. Keep only citations we can verify.
  const cited = validateCitations(answer.citations, retrieved.chunks);
  result.citations = cited.valid;
  result.checks.invalid_citations = cited.invalid;
  if (cited.invalid.length > 0) notes.push(`dropped ${cited.invalid.length} unverifiable citation(s)`);

  // 4b. Abstain when the model says so, or when nothing it claimed can be verified.
  if (!answer.enough_evidence || answer.score === null) {
    notes.push("model reported insufficient evidence");
    return result;
  }
  if (cited.valid.length === 0) {
    notes.push("abstained in code: score had no verifiable citation");
    return result;
  }

  // 4c. Business rules.
  let score = answer.score;
  if (answer.hard_disqualifier && score > RULES.hardDisqualifierMaxScore) {
    notes.push(`score capped from ${score} to ${RULES.hardDisqualifierMaxScore} (hard disqualifier)`);
    score = RULES.hardDisqualifierMaxScore;
  } else if (answer.soft_disqualifiers.length > 0 && score > RULES.softDisqualifierMaxScore) {
    notes.push(`score capped from ${score} to ${RULES.softDisqualifierMaxScore} (soft disqualifier: nurture)`);
    score = RULES.softDisqualifierMaxScore;
  }
  result.score = score;
  result.band = bandFor(score);
  result.hard_disqualifier = answer.hard_disqualifier;
  result.soft_disqualifiers = answer.soft_disqualifiers;
  result.status = !answer.hard_disqualifier && score >= RULES.qualifiedMinScore ? "qualified" : "disqualified";

  // 5. Email draft for qualified companies only.
  if (result.status === "qualified") {
    result.email = await draftEmail(company, { score, reasoning: answer.reasoning }, deps, usage, result);
  }
  return result;
}

async function draftEmail(
  company: Company,
  qualification: { score: number; reasoning: string },
  deps: QualifyDeps,
  usage: Usage,
  result: QualificationResult,
): Promise<EmailDraft | null> {
  const retrieved = await retrieveForQueries(emailQueries(company), deps, deps.retrieval);
  const drafted = await generateValidated(deps.generate, {
    name: "email_draft",
    schema: EmailModelSchema,
    system: EMAIL_SYSTEM,
    user: emailUserPrompt(company, qualification, retrieved.chunks),
  });
  addUsage(usage, drafted.usage);
  if (!drafted.data) {
    result.checks.notes.push("email draft skipped: invalid model output");
    return null;
  }

  const cited = validateCitations(drafted.data.citations, retrieved.chunks);
  result.checks.email_invalid_citations = cited.invalid;
  const wordCount = drafted.data.body.trim().split(/\s+/).length;
  if (wordCount > RULES.emailMaxWords) result.checks.notes.push(`email is ${wordCount} words (limit ${RULES.emailMaxWords})`);

  return { subject: drafted.data.subject, body: drafted.data.body, citations: cited.valid, word_count: wordCount };
}

function addUsage(total: Usage, add: Usage): void {
  total.input_tokens += add.input_tokens;
  total.output_tokens += add.output_tokens;
}
