import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/** A chunk as stored in the database. */
export interface StoredChunk {
  id: string;
  doc: string;
  heading: string;
  content: string;
  content_hash: string;
  embedding: number[];
}

/** A chunk returned by similarity search. */
export interface RetrievedChunk {
  id: string;
  doc: string;
  heading: string;
  content: string;
  similarity: number;
}

/** The four operations the app needs. Supabase in live mode, in-memory for tests and demo. */
export interface VectorStore {
  existingHashes(): Promise<Map<string, string>>;
  upsert(rows: StoredChunk[]): Promise<void>;
  remove(ids: string[]): Promise<void>;
  match(queryEmbedding: number[], k: number, minSimilarity: number): Promise<RetrievedChunk[]>;
}

const TABLE = "kb_chunks";

export function createSupabaseStore(url: string, serviceRoleKey: string): VectorStore {
  // Server-side CLI: no browser session to persist.
  const db: SupabaseClient = createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // pgvector parses the text form "[0.1,0.2,...]", which is exactly JSON.stringify of an array.
  const toVector = (v: number[]) => JSON.stringify(v);

  return {
    async existingHashes() {
      const { data, error } = await db.from(TABLE).select("id, content_hash");
      if (error) throw new Error(`Supabase select failed: ${error.message}`);
      return new Map((data ?? []).map((row) => [row.id as string, row.content_hash as string]));
    },

    async upsert(rows) {
      if (rows.length === 0) return;
      const now = new Date().toISOString();
      const { error } = await db
        .from(TABLE)
        .upsert(rows.map((r) => ({ ...r, embedding: toVector(r.embedding), updated_at: now })));
      if (error) throw new Error(`Supabase upsert failed: ${error.message}`);
    },

    async remove(ids) {
      if (ids.length === 0) return;
      const { error } = await db.from(TABLE).delete().in("id", ids);
      if (error) throw new Error(`Supabase delete failed: ${error.message}`);
    },

    async match(queryEmbedding, k, minSimilarity) {
      const { data, error } = await db.rpc("match_chunks", {
        query_embedding: toVector(queryEmbedding),
        match_count: k,
        min_similarity: minSimilarity,
      });
      if (error) throw new Error(`Supabase match_chunks failed: ${error.message}`);
      return (data ?? []) as RetrievedChunk[];
    },
  };
}

export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length) throw new Error(`Vector length mismatch: ${a.length} vs ${b.length}`);
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    const x = a[i]!;
    const y = b[i]!;
    dot += x * y;
    normA += x * x;
    normB += y * y;
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

/** Same behavior as match_chunks, computed in memory. Fine for a few hundred chunks. */
export function createMemoryStore(initial: StoredChunk[] = []): VectorStore & { rows: Map<string, StoredChunk> } {
  const rows = new Map(initial.map((r) => [r.id, r]));

  return {
    rows,
    async existingHashes() {
      return new Map([...rows.values()].map((r) => [r.id, r.content_hash]));
    },
    async upsert(newRows) {
      for (const r of newRows) rows.set(r.id, r);
    },
    async remove(ids) {
      for (const id of ids) rows.delete(id);
    },
    async match(queryEmbedding, k, minSimilarity) {
      return [...rows.values()]
        .map((r) => ({
          id: r.id,
          doc: r.doc,
          heading: r.heading,
          content: r.content,
          similarity: cosineSimilarity(queryEmbedding, r.embedding),
        }))
        .filter((r) => r.similarity >= minSimilarity)
        .sort((a, b) => b.similarity - a.similarity)
        .slice(0, k);
    },
  };
}
