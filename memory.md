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
- **Multi-query retrieval:** one query per criterion (industry, size, country, signals), merged by best similarity, max 10 chunks. One blended query blurs independent criteria.
- **Business rules in code, not only in the prompt:** missing key fields → abstain without a model call; no chunk above threshold → abstain; no verifiable citation → abstain; hard disqualifier caps score at 20; status derived from score (≥ 40 qualified). Every rule applied is logged in `checks.notes`.
- **Two model calls per qualified company** (judgment, then email with its own retrieval): smaller prompts, email only when worth it, separately testable.
- **Structured Outputs + Zod + one retry** with the validation error appended. `json_valid_first_try` is tracked for evals.
- **Record/replay keyed by sha256 of the exact request.** `npm run record` uses an in-memory index (same as demo) so replay reproduces the recorded run exactly.
- **Evals:** expected labels come from the KB and are committed before any run; dev (seen) vs holdout (never used for tuning) splits; 3 runs per case; reports kept for every run so the README can show before/after.
- **Scoring procedure in the prompt, written in KB terms** (hard → 0–20, soft → 20–39, partly met → 40–69, high only with strong-fit level or buying signal). Code caps soft disqualifiers at 39 and hard at 20.
- **Retrieval merge keeps each query's best chunk first**, then fills by similarity (max 12 chunks).
- **Prompt includes today's date** (recording date in demo) for time-dependent rules.
- **HubSpot via service key + plain fetch** (no SDK). Companies on the dated path `/crm/objects/2026-09/companies`, notes on `/crm/v3/objects/notes` (association type 190). Only qualified results are pushed; `npm run crm` is separate from `qualify` so results can be reviewed before anything reaches the CRM.
- **Clay = CSV only** (Free plan). Headers are normalized so renamed Clay columns still load.

## History

- Phase 0: plan, root files, folder structure, `git init`.
- Phase 1: knowledge base, companies CSV, migration, chunker, ingest, search. Verified live: 39 chunks ingested, idempotent re-run, correct top chunks.
- Phase 2: qualification + email drafts + record/replay demo. Live: 104/104 citations valid, 19/19 JSON first try; calibration problems found and left for Phase 3 (measure before fixing).
- Phase 3: evals. Label accuracy 80% → 89% → 99% (holdout 76% → 93% → 98%) across three runs.
- Phase 4: Clay CSV (real Free-plan export) and HubSpot adapter, tested live (create, update, notes).
- Phase 5: full README, CI without secrets (verified in a clean clone), history scan clean.

## Lessons

- `text-embedding-3-small` cosine scores on this KB are low in absolute terms: relevant chunks 0.26–0.67, an off-topic question ("capital of France") ≤ 0.144. A 0.30 threshold dropped a correct hit (crypto → hard disqualifiers at 0.277); 0.20 keeps it and still returns nothing off-topic. Thresholds must be set from observed scores, not intuition.
- Markdown tables embed poorly: the pricing table ranked 4th for a direct pricing question.
- Embeddings are not bit-for-bit deterministic: the same text embedded twice gives slightly different vectors. A recorder must reuse the first vector per text or replay drifts.
- `gpt-6-luna` is a reasoning model and its scores vary between runs (same company 62–74). Evals need repeated runs or an explicit variance note.
- Citation checks passing does not mean judgments are right: the model cited the soft-disqualifier rule for Tessaro and still scored it 74. Grounding and calibration are separate metrics.
- KB wording matters as much as the prompt: "headquarters and operations outside Europe" made the model abstain on an Argentinian company.
- The Bash sandbox blocks `mkdir`/`rm` in some new folders; create folders with the Write tool.
- Adding retrieval queries can silently crowd out a criterion when merging by global similarity (country chunk recall 100% → 0%). A fix can cause a regression elsewhere: always re-run the full eval, and keep recall as a metric to explain accuracy changes.
- Time-dependent rules need the current date in the prompt; otherwise the model flips between answers.
- 99% on a small, self-written eval set is not real-world accuracy: always publish the caveats next to the number.
- Looking at a failing holdout case to diagnose a fix spends the holdout. The cleanest holdout number is the one before that fix (76% → 93%); write fresh holdout cases before claiming independence again.
- Vendor docs go stale fast: HubSpot removed private-app creation weeks before Phase 4. Check current docs before giving setup steps, and say what the docs do not confirm.
- HubSpot search is eventually consistent: a record changed seconds earlier may not be found, so an upsert by search can duplicate. Don't sync right after editing a record.

- Node's `process.loadEnvFile` does not override variables already set in the shell. Use `util.parseEnv` and assign explicitly when the project file must win.
- TypeScript 7 + `moduleResolution: Bundler` + `tsx` lets imports omit `.js` extensions; `noUncheckedIndexedAccess` catches array/record access bugs early.
