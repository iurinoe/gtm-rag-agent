// npm run search -- "question" [--k 6] [--min 0.3]
import { parseArgs } from "node:util";
import { retrieve } from "../rag/retrieve";
import { liveDeps, runCli } from "./deps";

runCli(async () => {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { k: { type: "string" }, min: { type: "string" } },
  });
  const question = positionals.join(" ").trim();
  if (!question) throw new Error('Usage: npm run search -- "your question" [--k 6] [--min 0.3]');

  const { config, embed, store } = liveDeps();
  const k = values.k ? Number(values.k) : config.RAG_TOP_K;
  const minSimilarity = values.min ? Number(values.min) : config.RAG_MIN_SIMILARITY;

  const results = await retrieve(question, { embed, store }, { k, minSimilarity });

  console.log(`\nQ: ${question}\n`);
  if (results.length === 0) {
    console.log(`No chunks above similarity ${minSimilarity}.`);
    return;
  }
  results.forEach((r, i) => {
    const preview = r.content.replace(/\s+/g, " ").slice(0, 160);
    console.log(`${i + 1}. [${r.similarity.toFixed(3)}] ${r.id}`);
    console.log(`   ${preview}${r.content.length > 160 ? "…" : ""}\n`);
  });
});
