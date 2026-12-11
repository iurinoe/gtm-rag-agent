# memory.md

Decisions, consolidated history and lessons that change future behavior. Keep it short.

## Decisions

- **No agent framework.** Retrieval, prompting, validation and tool calls are plain TypeScript so every step can be explained.
- **Models (checked against OpenAI docs, Dec 2026):** generation `gpt-6-luna` (cheapest current model), embeddings `text-embedding-3-small` (1536 dims, cheapest). Both configurable in `.env`. Structured Outputs (`json_schema`) support for `gpt-6-luna` is not explicitly documented: verify in Phase 2; Zod validation runs regardless.
- **Embedding dimension is fixed at 1536** in the migration. Changing the embedding model means a new migration + re-ingest.
- **"I don't know" is a first-class answer:** status `insufficient_evidence` with `score: null` when retrieval is weak or key company fields are missing.
- **Citations are verified in code**, not trusted: each cited quote must be a substring of a retrieved chunk.
- **Company data is untrusted input:** passed inside a delimited data block, never concatenated into instructions.
- **Fictional data uses the `.example` TLD** (reserved, RFC 2606) so no URL points at a real company.
- **Chunking:** split on `##` headings, pack paragraphs up to 1,200 chars, one-paragraph overlap when a section is split. Blockquotes are human notes and are dropped. Chunk id = `<doc>#<heading-slug>-<n>` (stable, used in citations).
- **Embedded text = `title > heading` + content**; stored/cited text = content only.
- **Idempotent ingest:** `content_hash = sha256(model + embedded text)`; unchanged chunks are skipped, removed ones deleted.
- **Dependencies are plain function types / small interfaces** (`Embedder`, `VectorStore`) so tests use fakes and the in-memory store mirrors `match_chunks`.
- **`kb_chunks` has RLS on and no policies**; only the service role (server-side CLI) reads/writes. `match_chunks` execute is revoked from anon/authenticated. The CLI therefore uses Supabase's **secret key** (`SUPABASE_SECRET_KEY`, `sb_secret_...`); the publishable key cannot read the table by design.
- **`.env` overrides shell variables** (custom loader): a globally exported key must not silently replace the project's key.

## History

- Phase 0: plan, root files, folder structure, `git init`.
- Phase 1: knowledge base, companies CSV, migration, chunker, ingest, search. Verified live: 39 chunks ingested, idempotent re-run, correct top chunks.

## Lessons

- `text-embedding-3-small` cosine scores on this KB are low in absolute terms: relevant chunks 0.26–0.67, an off-topic question ("capital of France") ≤ 0.144. A 0.30 threshold dropped a correct hit (crypto → hard disqualifiers at 0.277); 0.20 keeps it and still returns nothing off-topic. Thresholds must be set from observed scores, not intuition.
- Markdown tables embed poorly: the pricing table ranked 4th for a direct pricing question.

- Node's `process.loadEnvFile` does not override variables already set in the shell. Use `util.parseEnv` and assign explicitly when the project file must win.
- TypeScript 7 + `moduleResolution: Bundler` + `tsx` lets imports omit `.js` extensions; `noUncheckedIndexedAccess` catches array/record access bugs early.
