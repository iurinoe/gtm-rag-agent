import { loadConfig, loadEnvFile, requireKeys, type Config } from "../config";
import { createOpenAIEmbedder, type Embedder } from "../llm/openai";
import { createSupabaseStore, type VectorStore } from "../rag/store";

export interface LiveDeps {
  config: Config;
  embed: Embedder;
  store: VectorStore;
}

/** Wires real clients from .env. Fails early with a clear message when keys are missing. */
export function liveDeps(): LiveDeps {
  loadEnvFile();
  const config = loadConfig();
  requireKeys(config, ["OPENAI_API_KEY", "SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"]);
  return {
    config,
    embed: createOpenAIEmbedder(config.OPENAI_API_KEY, config.OPENAI_EMBEDDING_MODEL),
    store: createSupabaseStore(config.SUPABASE_URL, config.SUPABASE_SERVICE_ROLE_KEY),
  };
}

/** Prints only the message for expected errors; no stack trace noise in the terminal. */
export function runCli(main: () => Promise<void>): void {
  main().catch((error: unknown) => {
    console.error(`\nError: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  });
}
