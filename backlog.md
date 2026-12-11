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
- [x] 34 cases in `evals/cases.json` (20 dev + 14 holdout; incl. out-of-ICP, missing data, two prompt injections)
- [x] `npm run eval`: label accuracy, retrieval recall, citation validity, JSON validity, consistency, email length → `evals/reports/`
- [x] Baseline, then fixes, then re-runs (3 reports kept); 3 runs per case for variance
- [x] Demo mode: `npm run eval` prints the latest saved report
- [ ] P2 `holdout-corvina-contract-ending` is medium in 1/3 runs; the competitor-tool objection chunk is never retrieved (recall 50%)
- [ ] P2 Recall gaps: `dev-ferro-figli` (volume chunk), `holdout-consulting` (soft-disqualifier chunk)
- [ ] P2 Write more holdout cases with someone else's judgment to reduce author bias
- [ ] P2 Pricing table still retrieves poorly (not covered by evals yet)

## Phase 4 — Clay and HubSpot (must not block publishing)
- [x] Clay CSV import (real Free-plan export) mapped to the same schema
- [x] Clay webhook/API: not available on the Free plan (Growth and up), not used
- [x] HubSpot adapter (company upsert + note, service key); falls back to file export without a key
- [ ] P2 HubSpot duplicates from search lag: consider a custom unique property for a true upsert

## Phase 5 — Publish readiness
- [x] README: problem, Mermaid diagram, real demo I/O, how to run, eval results, trade-offs, limitations
- [x] GitHub Actions: typecheck + tests + keyless demo (no keys)
- [x] Secret and personal-data scan of the full git history
- [ ] P1 Confirm the first CI run on GitHub is green (Node 22 not tested locally)
