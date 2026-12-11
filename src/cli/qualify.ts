// npm run qualify [-- --input data/companies.csv] [--only "Company name"] [--limit 5] [--concurrency 4]
import { parseArgs } from "node:util";
import { loadCompanies } from "../data/companies";
import { createDeps } from "../deps";
import { ReplayMissError } from "../llm/replay";
import { writeResults } from "../output/export";
import { qualifyAll } from "../qualify/run";
import { runCli } from "./shared";

runCli(async () => {
  const { values } = parseArgs({
    options: {
      input: { type: "string", default: "data/companies.csv" },
      only: { type: "string" },
      limit: { type: "string" },
      concurrency: { type: "string", default: "4" },
    },
  });

  const deps = await createDeps();
  const { companies: all, errors } = await loadCompanies(values.input);
  for (const e of errors) console.warn(`Skipping line ${e.row}: ${e.message}`);

  let companies = values.only ? all.filter((c) => c.company_name === values.only) : all;
  if (values.limit) companies = companies.slice(0, Number(values.limit));
  if (companies.length === 0) throw new Error("No companies to qualify.");

  console.log(`Mode: ${deps.label}`);
  console.log(`Qualifying ${companies.length} companies from ${values.input}\n`);

  const started = Date.now();
  let results;
  try {
    results = await qualifyAll(companies, deps, { concurrency: Number(values.concurrency), log: console.log });
  } catch (error) {
    if (error instanceof ReplayMissError) {
      throw new Error(`${error.message}\nDemo mode only replays the recorded input (data/companies.csv). Run "npm run record" with real keys after changing prompts or data.`);
    }
    throw error;
  }

  const count = (status: string) => results.filter((r) => r.status === status).length;
  const tokens = results.reduce((t, r) => ({ in: t.in + r.usage.input_tokens, out: t.out + r.usage.output_tokens }), { in: 0, out: 0 });
  const files = await writeResults(results);

  console.log(
    `\n${count("qualified")} qualified · ${count("disqualified")} disqualified · ${count("insufficient_evidence")} insufficient evidence`,
  );
  console.log(`Tokens: ${tokens.in} in / ${tokens.out} out · ${((Date.now() - started) / 1000).toFixed(1)}s`);
  console.log(`Wrote ${files.json} and ${files.csv}. Nothing was sent.`);
});
