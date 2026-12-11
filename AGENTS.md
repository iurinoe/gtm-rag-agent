# AGENTS.md — gtm-rag-agent

Permanent context and rules for any LLM or coding agent working in this repo.

## What this project is

A personal portfolio project: a CLI agent that takes a list of (fictional) companies, qualifies each one against a (fictional) B2B product's knowledge base using RAG, and drafts a first outreach email. It is **not** a production system.

Pipeline: `CSV of companies → retrieve knowledge chunks (pgvector) → LLM qualification (score 0–100 + reasoning + citations, JSON validated by Zod) → email draft → CRM adapter (HubSpot or CSV/JSON export)`. An eval harness measures quality.

## Session protocol

1. **On start:** read `restart.md` (where we stopped, next exact step) and `backlog.md` (open tasks, P0/P1/P2).
2. **At the end of each phase:** update `restart.md`, `backlog.md` and `memory.md`. Keep `memory.md` short: only decisions and lessons that change future behavior.
3. Do not rewrite `AGENTS.md` / `CLAUDE.md` wholesale. Edit only what actually changed.

## Hard rules

- **Never commit secrets.** Keys live only in `.env` (git-ignored). `.env.example` lists variable names only. Never ask the owner to paste keys into a chat.
- **Public repo, fictional data only.** No real companies, people, employers, clients or personal data anywhere, including `memory.md`, `backlog.md` and `restart.md`. Company sites use the reserved `.example` TLD.
- **Nothing is ever sent.** Email drafts are written to files or the CRM as notes/drafts only.
- **Ask before creating any resource that can cost money** (cloud projects, paid API usage beyond small test runs, paid plans).
- **No push, no remote creation.** Small local commits with clear messages; the owner publishes.
- Publish real eval results, even when they are bad, and explain what changed between runs.

## Stack and conventions

- TypeScript (strict), Node 20+, ESM. No agent frameworks (no LangChain, LlamaIndex, etc.): the mechanism is the point.
- OpenAI API for embeddings and generation; model names come from `.env`.
- Supabase Postgres + pgvector; SQL migrations versioned in `supabase/migrations/`.
- Zod for every LLM output and every external input. Vitest for tests.
- CLI only: `npm run ingest`, `npm run search`, `npm run qualify`, `npm run eval`.
- Demo mode (`DEMO=1`, or automatic when `OPENAI_API_KEY` is missing) replays recorded responses so the project runs without keys.
- Tests and CI never call real APIs: use mocks or recorded fixtures.
- Prefer simple, readable code over abstractions. One module per concern; no classes unless they earn it.
- Code, comments, commits and README in English.

## Layout

```
src/         application code (config, llm, rag, qualify, crm, cli)
data/        fictional input CSVs
knowledge/   fictional product knowledge base (Markdown)
supabase/    SQL migrations
evals/       eval cases, runner output, reports
tests/       Vitest unit tests
docs/        plan and design notes
```
