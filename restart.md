# restart.md

## Where we stopped

Phase 1 is done and verified live (Supabase + OpenAI):

- `npm run ingest` → "Embedded 39, unchanged 0, deleted 0"; second run → "Embedded 0, unchanged 39".
- `npm run search -- "Do we sell to companies under 50 employees?"` → `icp#company-size-1` (0.510) and `disqualification#soft-disqualifiers-1` (0.453) on top.
- Default `RAG_MIN_SIMILARITY` lowered from 0.30 to 0.20 based on real scores (see memory.md).

Waiting for the owner's OK to start Phase 2.

## Next exact step

Phase 2: CSV loader with Zod → retrieval query built from company fields → qualification prompt + Zod schema + citation validator → `insufficient_evidence` path → email draft → `npm run qualify` writing `out/results.json` and `out/results.csv`. First, verify Structured Outputs works with `gpt-6-luna`.

## Done when (Phase 2)

`npm run qualify` processes all 20 rows of `data/companies.csv`; every result passes Zod, every citation quote exists in a retrieved chunk, Gridwise comes back as `insufficient_evidence`, and Velto Trade is not scored 100.
