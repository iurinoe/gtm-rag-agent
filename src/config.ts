import { existsSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { z } from "zod";

/** Must match the vector(1536) column in supabase/migrations/0001_init.sql. */
export const EMBEDDING_DIMENSIONS = 1536;

const EnvSchema = z.object({
  OPENAI_API_KEY: z.string().optional(),
  OPENAI_CHAT_MODEL: z.string().default("gpt-6-luna"),
  OPENAI_EMBEDDING_MODEL: z.string().default("text-embedding-3-small"),
  SUPABASE_URL: z.url().optional(),
  SUPABASE_SECRET_KEY: z.string().optional(),
  /** Results shown by `npm run search`. */
  RAG_TOP_K: z.coerce.number().int().min(1).max(50).default(6),
  /** Chunks kept per criterion query during qualification. */
  RAG_PER_QUERY_K: z.coerce.number().int().min(1).max(20).default(4),
  /** Chunks sent to the model after merging all criterion queries. */
  RAG_MAX_CHUNKS: z.coerce.number().int().min(1).max(30).default(12),
  RAG_MIN_SIMILARITY: z.coerce.number().min(-1).max(1).default(0.2),
  HUBSPOT_SERVICE_KEY: z.string().optional(), // HubSpot service key (legacy private apps can no longer be created)
  DEMO: z.string().optional(),
  RECORDINGS_PATH: z.string().default("fixtures/recordings.json"),
});

export type Env = z.infer<typeof EnvSchema>;

export interface Config extends Env {
  /** "demo" replays recorded responses and needs no keys. */
  mode: "live" | "demo";
}

/**
 * Loads `.env` into process.env if the file exists. Only CLIs call this; tests pass env explicitly.
 * Values in `.env` override variables already exported in the shell (Node's process.loadEnvFile
 * does the opposite), so a global OPENAI_API_KEY never silently replaces this project's key.
 */
export function loadEnvFile(path = ".env"): void {
  if (!existsSync(path)) return; // No .env file: fine for demo mode and CI.
  const values = parseEnv(readFileSync(path, "utf8"));
  for (const [key, value] of Object.entries(values)) {
    if (value && value.trim() !== "") process.env[key] = value;
  }
}

/** Parses and validates environment variables. Empty strings (e.g. `KEY=` in .env) count as unset. */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const cleaned = Object.fromEntries(
    Object.entries(env).filter(([, value]) => value !== undefined && value.trim() !== ""),
  );
  const parsed = EnvSchema.safeParse(cleaned);
  if (!parsed.success) {
    throw new Error(`Invalid environment configuration:\n${z.prettifyError(parsed.error)}`);
  }
  const demo = parsed.data.DEMO === "1" || !parsed.data.OPENAI_API_KEY;
  return { ...parsed.data, mode: demo ? "demo" : "live" };
}

/** Throws a readable error listing every missing variable, instead of failing later inside an SDK. */
export function requireKeys<K extends keyof Env>(config: Config, keys: K[]): asserts config is Config & Required<Pick<Env, K>> {
  const missing = keys.filter((key) => !config[key]);
  if (missing.length > 0) {
    throw new Error(
      `Missing ${missing.join(", ")}. Copy .env.example to .env and fill these in.`,
    );
  }
}
