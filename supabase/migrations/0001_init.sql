-- 0001_init.sql
-- Knowledge-base chunks with embeddings, plus a similarity search function.
-- Run once in the Supabase SQL Editor (or with `supabase db push`).

-- pgvector lives in the `extensions` schema, as Supabase recommends.
create extension if not exists vector with schema extensions;

create table if not exists public.kb_chunks (
  id            text primary key,              -- stable id: "<doc>#<heading-slug>-<n>"
  doc           text not null,                 -- source file name without extension
  heading       text not null,                 -- section heading the chunk came from
  content       text not null,                 -- chunk text (what gets cited)
  content_hash  text not null,                 -- sha256(model + embedded text): skip unchanged chunks on re-ingest
  embedding     extensions.vector(1536) not null, -- text-embedding-3-small dimension
  updated_at    timestamptz not null default now()
);

-- HNSW index for cosine distance. Overkill for ~50 chunks, but it is what a real table would use.
create index if not exists kb_chunks_embedding_idx
  on public.kb_chunks using hnsw (embedding extensions.vector_cosine_ops);

-- Row Level Security on with no policies: only the service role (server-side CLI) can read or write.
alter table public.kb_chunks enable row level security;

-- Top-k chunks by cosine similarity (1 - cosine distance), filtered by a minimum similarity.
create or replace function public.match_chunks(
  query_embedding extensions.vector(1536),
  match_count     int   default 6,
  min_similarity  float default 0
)
returns table (id text, doc text, heading text, content text, similarity float)
language sql
stable
set search_path = public, extensions
as $$
  select c.id, c.doc, c.heading, c.content,
         1 - (c.embedding <=> query_embedding) as similarity
  from public.kb_chunks c
  where 1 - (c.embedding <=> query_embedding) >= min_similarity
  order by c.embedding <=> query_embedding
  limit match_count;
$$;

-- The function is only meant for the service role.
revoke execute on function public.match_chunks(extensions.vector, int, float) from public, anon, authenticated;
