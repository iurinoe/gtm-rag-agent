# restart.md

## Where we stopped

All five phases are done.

- README is complete: problem, keyless demo with real output, Mermaid diagram, rules in code, eval results and caveats (including that the final holdout number is not independent), what was tested live with Clay and HubSpot, how to run, cost, design choices, limitations.
- CI (`.github/workflows/ci.yml`, Node 22, no secrets): typecheck, 66 tests, keyless demo, `npm run crm` without a key. Verified locally in a clean clone without `.env` (Node 26); the first GitHub run confirms Node 22.
- Git history scanned: only the noreply author email, no `.env`, no keys, no project or account ids.

## Next exact step

Nothing required. Optional follow-ups are in `backlog.md` (fresh holdout cases written by someone else, recall gaps, pricing-table retrieval, true HubSpot upsert).

## Done when

The owner publishes and the first CI run on GitHub is green.
