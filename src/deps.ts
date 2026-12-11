import { loadConfig, loadEnvFile, requireKeys, type Config } from "./config";
import { createOpenAIEmbedder, createOpenAIGenerator, type Embedder, type JsonGenerator } from "./llm/openai";
import { loadReplay } from "./llm/replay";
import { runIngest } from "./rag/ingest";
import { loadKnowledgeChunks } from "./rag/knowledge";
import { createMemoryStore, createSupabaseStore, type VectorStore } from "./rag/store";
import type { RetrievalSettings } from "./qualify/retrieval";

/** Everything a command needs. Live and demo provide the same shape, so commands don't care. */
export interface Deps {
  config: Config;
  embed: Embedder;
  generate: JsonGenerator;
  store: VectorStore;
  retrieval: RetrievalSettings;
  /** Date judgments are made on (YYYY-MM-DD): today live, the recording date in demo. */
  asOf: string;
  /** One line for the terminal: which mode and models are in use. */
  label: string;
}

export function retrievalSettings(config: Config): RetrievalSettings {
  return { perQueryK: config.RAG_PER_QUERY_K, maxChunks: config.RAG_MAX_CHUNKS, minSimilarity: config.RAG_MIN_SIMILARITY };
}

/** Live mode needs OpenAI + Supabase keys; demo mode needs only the recordings file. */
export async function createDeps(): Promise<Deps> {
  loadEnvFile();
  const config = loadConfig();
  return config.mode === "demo" ? demoDeps(config) : liveDepsFrom(config);
}

/** For commands that only make sense against real services (ingest, record). */
export function liveDeps(): Deps {
  loadEnvFile();
  const config = loadConfig();
  if (config.mode === "demo") {
    throw new Error("This command needs live mode: set OPENAI_API_KEY in .env and unset DEMO.");
  }
  return liveDepsFrom(config);
}

function liveDepsFrom(config: Config): Deps {
  requireKeys(config, ["OPENAI_API_KEY", "SUPABASE_URL", "SUPABASE_SECRET_KEY"]);
  return {
    config,
    embed: createOpenAIEmbedder(config.OPENAI_API_KEY, config.OPENAI_EMBEDDING_MODEL),
    generate: createOpenAIGenerator(config.OPENAI_API_KEY, config.OPENAI_CHAT_MODEL),
    store: createSupabaseStore(config.SUPABASE_URL, config.SUPABASE_SECRET_KEY),
    retrieval: retrievalSettings(config),
    asOf: new Date().toISOString().slice(0, 10),
    label: `live · ${config.OPENAI_CHAT_MODEL} · ${config.OPENAI_EMBEDDING_MODEL} · Supabase pgvector`,
  };
}

async function demoDeps(config: Config): Promise<Deps> {
  const replay = await loadReplay(config.RECORDINGS_PATH);
  const store = await memoryStoreFromKnowledge(replay.embed, replay.meta.embeddingModel);
  return {
    config: { ...config, OPENAI_CHAT_MODEL: replay.meta.chatModel, OPENAI_EMBEDDING_MODEL: replay.meta.embeddingModel },
    embed: replay.embed,
    generate: replay.generate,
    store,
    retrieval: retrievalSettings(config),
    asOf: replay.meta.recordedAt.slice(0, 10),
    label: `demo · replaying ${config.RECORDINGS_PATH} (recorded ${replay.meta.recordedAt.slice(0, 10)} with ${replay.meta.chatModel})`,
  };
}

/** Builds an in-memory index of the knowledge base. Used by demo mode and by `npm run record`. */
export async function memoryStoreFromKnowledge(embed: Embedder, embeddingModel: string): Promise<VectorStore> {
  const store = createMemoryStore();
  await runIngest(await loadKnowledgeChunks(), { embed, store, embeddingModel });
  return store;
}
