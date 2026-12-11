# backlog.md

Open tasks, prioritized. P0 = blocks the current phase, P1 = needed before publishing, P2 = nice to have.

## Phase 1 — Data, ingestion, search
- [x] `package.json`, `tsconfig.json` (strict), Vitest, `src/config.ts` (env parsed with Zod)
- [x] Fictional product knowledge base in `knowledge/` (9 docs)
- [x] `data/companies.csv` with 20 fictional companies (incl. out-of-ICP, missing data, prompt injection)
- [x] Migration `0001_init.sql`: pgvector, `kb_chunks`, HNSW index, RLS, `match_chunks`
- [x] Markdown chunker + tests
- [x] `npm run ingest` (idempotent by content hash) + tests with a fake embedder
- [x] `npm run search -- "question"`
- [x] Live run: apply migration, ingest, search
- [x] Tune `RAG_MIN_SIMILARITY` from real similarity scores (0.30 → 0.20)
- [ ] P1 Pricing table retrieves poorly ("How much does the Growth plan cost?" → `pricing#list-prices-1` only 4th). Options: add a prose sentence per plan, or hybrid search (pgvector + Postgres full-text). Measure in Phase 3 before changing.

## Phase 2 — Qualification and email draft
- [x] CSV loader validated with Zod (empty fields → missing data)
- [x] Multi-query retrieval built from company fields
- [x] Zod schemas for model output; citation validator
- [x] Prompt with delimited untrusted company data; `insufficient_evidence` path
- [x] Structured Outputs (`json_schema`) verified with `gpt-6-luna`
- [x] Email draft from its own retrieval + company data only
- [x] `npm run qualify` → `out/results.json` + `out/results.csv`
- [x] Record/replay for demo mode (`npm run record`, `npm run demo`)

## Phase 3 — Evals
- [ ] P0 ≥15 cases in `evals/cases.json` (incl. out-of-ICP, missing data, prompt injection)
- [ ] P0 `npm run eval`: band accuracy, retrieval recall@k, citation validity, JSON validity → `evals/reports/`
- [ ] P0 Baseline run, then fix and re-run (keep both reports):
  - Over-scoring of soft disqualifiers (Tessaro, Ferro & Figli, Nordhafen): add an explicit scoring rubric to the prompt
  - "Headquarters and operations outside Europe" is ambiguous with a single `country` field (Pampas): reword the KB / state that `country` is the HQ country
- [ ] P1 Run-to-run variance: run evals N times (e.g. 3) and report mean/min, or report one run and state the variance
- [ ] P1 Record eval cases too, so `npm run eval` works in demo mode

## Phase 4 — Clay and HubSpot (must not block publishing)
- [ ] P1 Clay CSV import mapped to the same schema
- [ ] P2 Clay webhook/API only if the free plan allows it (verify; sources disagree)
- [ ] P1 HubSpot adapter (company upsert + note); falls back to file export without a token

## Phase 5 — Publish readiness
- [ ] P1 README: problem, Mermaid diagram, real demo I/O, how to run, eval results, trade-offs, limitations
- [ ] P1 GitHub Actions: typecheck + tests (no keys)
- [ ] P1 Secret and personal-data scan of the full git history
