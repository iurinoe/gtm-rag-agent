// npm run record — run the pipeline with real OpenAI calls and save every response,
// so demo mode (DEMO=1 or no OPENAI_API_KEY) can replay it without keys.
//
// Retrieval uses an in-memory index built from the recorded (Float32-rounded) embeddings,
// exactly like demo mode, so replay sees the same chunks and the same prompts.
import { loadCompanies } from "../data/companies";
import { liveDeps, memoryStoreFromKnowledge } from "../deps";
import { createRecorder } from "../llm/replay";
import { writeResults } from "../output/export";
import { retrieve } from "../rag/retrieve";
import { qualifyAll } from "../qualify/run";
import { runCli, SAMPLE_QUESTIONS } from "./shared";

runCli(async () => {
  const live = liveDeps();
  const { config } = live;
  const recorder = createRecorder({ chatModel: config.OPENAI_CHAT_MODEL, embeddingModel: config.OPENAI_EMBEDDING_MODEL });
  const embed = recorder.wrapEmbedder(live.embed);
  const generate = recorder.wrapGenerator(live.generate);
  const store = await memoryStoreFromKnowledge(embed, config.OPENAI_EMBEDDING_MODEL);

  console.log(`Recording with ${config.OPENAI_CHAT_MODEL} + ${config.OPENAI_EMBEDDING_MODEL}\n`);

  for (const question of SAMPLE_QUESTIONS) {
    await retrieve(question, { embed, store }, { k: config.RAG_TOP_K, minSimilarity: config.RAG_MIN_SIMILARITY });
  }

  const { companies } = await loadCompanies("data/companies.csv");
  const results = await qualifyAll(companies, { embed, generate, store, retrieval: live.retrieval, asOf: recorder.file.meta.recordedAt.slice(0, 10) }, { concurrency: 4, log: console.log });
  await writeResults(results);

  await recorder.save(config.RECORDINGS_PATH);
  const { embeddings, generations } = recorder.file;
  console.log(
    `\nSaved ${Object.keys(embeddings).length} embeddings and ${Object.keys(generations).length} generations to ${config.RECORDINGS_PATH}.`,
  );
});
