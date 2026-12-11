import { readdir, readFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { chunkMarkdown, type Chunk } from "./chunk";

/** Reads every Markdown file in the knowledge directory and chunks it. Sorted for stable output. */
export async function loadKnowledgeChunks(dir = "knowledge"): Promise<Chunk[]> {
  const files = (await readdir(dir)).filter((f) => f.endsWith(".md")).sort();
  const chunks: Chunk[] = [];
  for (const file of files) {
    const markdown = await readFile(join(dir, file), "utf8");
    chunks.push(...chunkMarkdown(basename(file, ".md"), markdown));
  }
  return chunks;
}
