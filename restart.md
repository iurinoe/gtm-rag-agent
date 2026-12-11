# restart.md

## Where we stopped

Phase 3 is done. `npm run eval` runs 34 cases (20 dev, 14 holdout) × 3 runs and writes `evals/reports/<label>.{json,md}`. Three reports are committed:

| Run | Label accuracy (all / dev / holdout) |
|---|---|
| baseline | 80% / 83% / 76% |
| after-calibration | 89% / 87% / 93% |
| after-retrieval-fix | 99% / 100% / 98% |

The README has the before/after table, what changed between runs and the caveats. Demo recordings were re-recorded for the current prompts; `npm run demo` reproduces the recorded run exactly, and `npm run eval` in demo mode prints the latest saved report.

## Next exact step

Phase 4: Clay CSV import mapped to the company schema (check the free plan for webhook/API access first), then a HubSpot adapter that upserts a company and adds a note with score, reasoning and email draft; without a token it falls back to the file export. Ask the owner before creating any HubSpot private app.

## Done when (Phase 4)

One qualified result appears in HubSpot (or in `out/` when there is no token), and a Clay-format CSV goes through `npm run qualify -- --input <file>` unchanged.
