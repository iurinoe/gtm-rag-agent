import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { loadConfig, loadEnvFile, requireKeys } from "../src/config";

describe("loadEnvFile", () => {
  afterEach(() => {
    delete process.env.GTM_TEST_A;
    delete process.env.GTM_TEST_B;
  });

  it("lets .env override shell variables but ignores empty values", () => {
    const file = join(mkdtempSync(join(tmpdir(), "gtm-")), ".env");
    writeFileSync(file, "GTM_TEST_A=from_file\nGTM_TEST_B=\n");
    process.env.GTM_TEST_A = "from_shell";
    process.env.GTM_TEST_B = "from_shell";

    loadEnvFile(file);

    expect(process.env.GTM_TEST_A).toBe("from_file");
    expect(process.env.GTM_TEST_B).toBe("from_shell");
  });

  it("does nothing when the file is missing", () => {
    expect(() => loadEnvFile("/nonexistent/.env")).not.toThrow();
  });
});

describe("loadConfig", () => {
  it("falls back to demo mode and defaults when no keys are set", () => {
    const config = loadConfig({ OPENAI_API_KEY: "", SUPABASE_URL: "" });
    expect(config.mode).toBe("demo");
    expect(config.OPENAI_EMBEDDING_MODEL).toBe("text-embedding-3-small");
    expect(config.RAG_TOP_K).toBe(6);
    expect(config.SUPABASE_URL).toBeUndefined();
  });

  it("uses live mode when a key is present, unless DEMO=1", () => {
    expect(loadConfig({ OPENAI_API_KEY: "sk-test" }).mode).toBe("live");
    expect(loadConfig({ OPENAI_API_KEY: "sk-test", DEMO: "1" }).mode).toBe("demo");
  });

  it("coerces numeric settings and rejects invalid ones", () => {
    expect(loadConfig({ RAG_TOP_K: "3" }).RAG_TOP_K).toBe(3);
    expect(() => loadConfig({ RAG_MIN_SIMILARITY: "2" })).toThrow(/Invalid environment/);
    expect(() => loadConfig({ SUPABASE_URL: "not-a-url" })).toThrow(/Invalid environment/);
  });
});

describe("requireKeys", () => {
  it("lists every missing key in one error", () => {
    const config = loadConfig({});
    expect(() => requireKeys(config, ["OPENAI_API_KEY", "SUPABASE_URL"])).toThrow(
      "Missing OPENAI_API_KEY, SUPABASE_URL",
    );
  });
});
