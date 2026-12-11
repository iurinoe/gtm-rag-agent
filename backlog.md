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
- [ ] P0 CSV loader validated with Zod (empty fields → missing data)
- [ ] P0 Retrieval query built from company fields
- [ ] P0 Zod schema for qualification output; citation validator
- [ ] P0 Prompt with delimited untrusted company data; `insufficient_evidence` path
- [ ] P0 Verify Structured Outputs (`json_schema`) works with the configured chat model
- [ ] P0 Email draft from retrieved chunks + company data only
- [ ] P0 `npm run qualify` → `out/results.json` + `out/results.csv`
- [ ] P0 Record/replay client for demo mode (`DEMO=1`), including a recorded KB index so `search` works without keys

## Phase 3 — Evals
- [ ] P0 ≥15 cases in `evals/cases.json` (incl. out-of-ICP, missing data, prompt injection)
- [ ] P0 `npm run eval`: band accuracy, retrieval recall@k, citation validity, JSON validity → `evals/reports/`

## Phase 4 — Clay and HubSpot (must not block publishing)
- [ ] P1 Clay CSV import mapped to the same schema
- [ ] P2 Clay webhook/API only if the free plan allows it (verify; sources disagree)
- [ ] P1 HubSpot adapter (company upsert + note); falls back to file export without a token

## Phase 5 — Publish readiness
- [ ] P1 README: problem, Mermaid diagram, real demo I/O, how to run, eval results, trade-offs, limitations
- [ ] P1 GitHub Actions: typecheck + tests (no keys)
- [ ] P1 Secret and personal-data scan of the full git history
