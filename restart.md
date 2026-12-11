# restart.md

## Where we stopped

Phase 1 code is done and tested offline (typecheck + 23 unit tests with fakes): fictional knowledge base (9 docs → 39 chunks), `data/companies.csv` (20 fictional companies), migration `0001_init.sql`, chunker, ingest (idempotent by content hash), memory + Supabase stores, `npm run ingest` and `npm run search`.

Not yet run against real services: waiting for `.env` (OpenAI + Supabase) and for the migration to be applied in the Supabase SQL Editor.

## Next exact step

1. Owner fills `.env` (`OPENAI_API_KEY`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`) and runs `supabase/migrations/0001_init.sql` in the SQL Editor.
2. `npm run ingest` → expect "Embedded 39, unchanged 0, deleted 0".
3. `npm run ingest` again → expect "Embedded 0, unchanged 39".
4. `npm run search -- "Do we sell to companies under 50 employees?"`.

## Done when (Phase 1)

Step 4 prints `disqualification#*` and `icp#company-size-1` among the top results, with similarity scores. Then tune `RAG_MIN_SIMILARITY` if needed and start Phase 2.
