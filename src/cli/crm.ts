// npm run crm [-- --input out/results.json] [--only "Company name"] [--dry-run]
//
// Pushes qualified results from `npm run qualify` to HubSpot: upsert the company, add a
// note with score, reasoning, sources and the email draft. Without HUBSPOT_SERVICE_KEY,
// in demo mode or with --dry-run it sends nothing and points to the file export instead.
import { readFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import { loadConfig, loadEnvFile } from "../config";
import { createHubSpotClient, syncResults } from "../crm/hubspot";
import type { QualificationResult } from "../qualify/schema";
import { runCli } from "./shared";

runCli(async () => {
  const { values } = parseArgs({
    options: {
      input: { type: "string", default: "out/results.json" },
      only: { type: "string" },
      "dry-run": { type: "boolean", default: false },
    },
  });

  const all = JSON.parse(await readFile(values.input, "utf8").catch(() => {
    throw new Error(`${values.input} not found. Run "npm run qualify" (or "npm run demo") first.`);
  })) as QualificationResult[];
  if (!Array.isArray(all)) throw new Error(`${values.input} is not a results file.`);
  const results = values.only ? all.filter((r) => r.company.company_name === values.only) : all;
  const qualified = results.filter((r) => r.status === "qualified");

  loadEnvFile();
  const config = loadConfig();
  const reason = values["dry-run"]
    ? "dry run"
    : config.mode === "demo"
      ? "demo mode"
      : !config.HUBSPOT_SERVICE_KEY
        ? "no HUBSPOT_SERVICE_KEY in .env"
        : null;

  if (reason) {
    console.log(`HubSpot: nothing sent (${reason}). ${qualified.length} qualified of ${results.length} would be pushed:`);
    for (const r of qualified) console.log(`  ${r.company.company_name} · score ${r.score} (${r.band})`);
    console.log(`\nAll results are already exported to out/results.json and out/results.csv for any CRM import.`);
    return;
  }

  console.log(`HubSpot: pushing ${qualified.length} qualified of ${results.length} results\n`);
  const outcomes = await syncResults(createHubSpotClient(config.HUBSPOT_SERVICE_KEY!), results, console.log);
  const created = outcomes.filter((o) => o.created).length;
  console.log(`\n${created} created · ${outcomes.length - created} updated · ${outcomes.length} notes added. No email was sent.`);
});
