// npm run ingest — chunk knowledge/*.md, embed new or changed chunks, upsert to Supabase.
import { liveDeps } from "../deps";
import { loadKnowledgeChunks } from "../rag/knowledge";
import { runIngest } from "../rag/ingest";
import { runCli } from "./shared";

runCli(async () => {
  const { config, embed, store } = liveDeps();
  const chunks = await loadKnowledgeChunks();
  const docs = new Set(chunks.map((c) => c.doc));
  console.log(`Loaded ${chunks.length} chunks from ${docs.size} documents.`);

  const result = await runIngest(chunks, { embed, store, embeddingModel: config.OPENAI_EMBEDDING_MODEL });
  console.log(
    `Embedded ${result.embedded}, unchanged ${result.unchanged}, deleted ${result.deleted} (model: ${config.OPENAI_EMBEDDING_MODEL}).`,
  );
});
