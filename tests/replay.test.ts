import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import type { JsonGenerator } from "../src/llm/openai";
import { createRecorder, decodeVector, encodeVector, loadReplay, ReplayMissError } from "../src/llm/replay";
import { generateValidated } from "../src/llm/structured";
import { mapWithConcurrency } from "../src/util/pool";

const request = { name: "probe", schema: z.object({ ok: z.boolean() }), system: "sys", user: "hello" };

describe("vector encoding", () => {
  it("round-trips through base64 Float32 with float32 precision", () => {
    const v = [0.1, -0.25, 1 / 3];
    const decoded = decodeVector(encodeVector(v));
    decoded.forEach((x, i) => expect(x).toBeCloseTo(v[i]!, 6));
  });
});

describe("record and replay", () => {
  it("replays exactly what was recorded and fails loudly on anything else", async () => {
    const path = join(mkdtempSync(join(tmpdir(), "gtm-")), "rec.json");
    const recorder = createRecorder({ chatModel: "chat-x", embeddingModel: "emb-x" });
    const embed = recorder.wrapEmbedder(async (texts) => texts.map((t) => [t.length, 1]));
    const generate = recorder.wrapGenerator(async () => ({ text: '{"ok":true}', usage: { input_tokens: 5, output_tokens: 2 } }));

    const recordedVectors = await embed(["abc"]);
    await generate(request);
    await recorder.save(path);

    const replay = await loadReplay(path);
    expect(replay.meta.chatModel).toBe("chat-x");
    expect(await replay.embed(["abc"])).toEqual(recordedVectors);
    expect((await replay.generate(request)).text).toBe('{"ok":true}');

    await expect(replay.embed(["other"])).rejects.toBeInstanceOf(ReplayMissError);
    await expect(replay.generate({ ...request, user: "changed prompt" })).rejects.toBeInstanceOf(ReplayMissError);
  });

  it("reuses the first vector for a repeated text, so record and replay match exactly", async () => {
    const recorder = createRecorder({ chatModel: "c", embeddingModel: "e" });
    let calls = 0;
    // A slightly non-deterministic embedder, like the real API.
    const embed = recorder.wrapEmbedder(async (texts) => texts.map(() => [1 + ++calls * 1e-6, 0]));

    const [first] = await embed(["same text"]);
    const [second, other] = await embed(["same text", "new text"]);
    expect(second).toEqual(first);
    expect(other).not.toEqual(first);
    expect(calls).toBe(2);
  });

  it("explains how to create recordings when the file is missing", async () => {
    await expect(loadReplay("/nonexistent/rec.json")).rejects.toThrow(/npm run record/);
  });
});

describe("generateValidated", () => {
  it("gives up after the retry and reports both errors", async () => {
    const generate: JsonGenerator = async () => ({ text: '{"ok":"yes"}', usage: { input_tokens: 1, output_tokens: 1 } });
    const r = await generateValidated(generate, request);
    expect(r.data).toBeUndefined();
    expect(r.attempts).toBe(2);
    expect(r.errors).toHaveLength(2);
    expect(r.usage.input_tokens).toBe(2);
  });
});

describe("mapWithConcurrency", () => {
  it("keeps input order and never exceeds the limit", async () => {
    let inFlight = 0;
    let peak = 0;
    const out = await mapWithConcurrency([30, 10, 20, 5], 2, async (ms, i) => {
      inFlight++;
      peak = Math.max(peak, inFlight);
      await new Promise((r) => setTimeout(r, ms));
      inFlight--;
      return i;
    });
    expect(out).toEqual([0, 1, 2, 3]);
    expect(peak).toBe(2);
  });
});
