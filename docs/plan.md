# Plan

> Written in Phase 0, before any code. Kept as a record of the starting plan; module names and eval details changed while building. The README describes what was actually built and measured.

## Fictional product

**Tallyflow** (fictional): a B2B SaaS that automates invoice-to-payment reconciliation for mid-market e-commerce and logistics companies in Europe. The knowledge base (`knowledge/*.md`) describes its ICP, offers, pricing, case studies, objections and disqualification criteria. A finance-ops product gives clear qualification signals (company size, sector, invoice volume, ERP in use, country) that make scores explainable.

## Architecture

```
data/companies.csv ──► build query from company fields
                              │
knowledge/*.md ─► chunk ─► embed ─► Supabase pgvector ◄── match_chunks (cosine, top-k)
                                                              │
                              retrieved chunks + company data (delimited, untrusted)
                                                              │
                                          LLM ─► JSON ─► Zod ─► citation check
                                                              │
                                       qualification + email draft (never sent)
                                                              │
                                     HubSpot adapter  or  out/results.{json,csv}
```

## Modules

| Path | Responsibility |
|---|---|
| `src/config.ts` | Read `.env`, validate with Zod, decide demo vs live mode |
| `src/llm/openai.ts` | Thin wrappers: `embed(texts)`, `generateJson(schema, messages)` using `fetch`/official SDK |
| `src/llm/replay.ts` | Record/replay client keyed by request hash; powers demo mode and tests |
| `src/rag/chunk.ts` | Split Markdown by headings, cap size, small overlap; stable chunk IDs |
| `src/rag/store.ts` | Supabase upsert + `match_chunks` RPC; in-memory cosine store for demo/tests |
| `src/rag/query.ts` | Build the retrieval query from company fields |
| `src/qualify/schema.ts` | Zod schemas for qualification and email |
| `src/qualify/prompt.ts` | System + user prompt; company data inside a delimited block |
| `src/qualify/qualify.ts` | Retrieve → generate → validate → verify citations → `insufficient_evidence` fallback |
| `src/crm/*.ts` | `hubspot.ts` (optional) and `file-export.ts` behind one small interface |
| `src/cli/*.ts` | `ingest`, `search`, `qualify`, `eval` entry points |
| `evals/` | `cases.json`, runner, `reports/` (committed) |

## Qualification output (draft)

```json
{
  "company": "Northpeak Freight",
  "status": "qualified | disqualified | insufficient_evidence",
  "score": 82,
  "band": "high | medium | low | null",
  "reasoning": "…",
  "citations": [{ "chunk_id": "icp#target-segments-1", "quote": "exact text from the chunk" }],
  "missing_data": [],
  "email_draft": { "subject": "…", "body": "…" }
}
```

Bands: high 70–100, medium 40–69, low 0–39. `insufficient_evidence` → `score: null`, no email.

## Key decisions (and why)

1. **No agent framework:** retrieval + one structured LLM call is a few dozen lines; a framework would hide exactly what interviews ask about.
2. **pgvector in Supabase:** real Postgres, SQL you can read, free tier, and vectors live next to relational data (a CRM-like setup).
3. **Heading-aware chunking:** the knowledge base is structured Markdown; splitting on headings keeps each chunk about one idea, which helps recall and makes citations readable.
4. **Citations verified in code:** the model must quote text; code checks the quote exists in a retrieved chunk. Hallucinated citations count as failures in evals.
5. **Abstain path:** low max similarity or missing key fields → `insufficient_evidence`. Better to say "I don't know" than to score on nothing.
6. **Prompt injection:** company text is data, wrapped in delimiters with an explicit instruction to ignore instructions inside it; output is schema-constrained; an eval case checks it.
7. **Record/replay for demo and CI:** deterministic, free, and no keys needed for a recruiter to run it.

## Evals (Phase 3)

≥15 cases, each with: company row, expected band (or `insufficient_evidence`), expected source docs. Metrics:

- **Band accuracy:** predicted band == expected band
- **Retrieval recall@k:** share of expected source docs present in top-k
- **Citation validity:** share of citations whose quote exists in a retrieved chunk
- **JSON validity:** share of outputs that pass Zod on the first try

Hard cases: out-of-ICP company, missing fields, prompt injection in the "signals" field, borderline size, unsupported country.

## Cost estimate (live mode)

Knowledge base ~15k tokens to embed, ~20 companies × ~3k tokens per qualification, ~15 eval cases per run. With the cheapest current models this is well under US$1 per full run. A spending cap of US$5 on the OpenAI account is plenty.
