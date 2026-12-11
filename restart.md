# restart.md

## Where we stopped

Phase 2 is done and verified live:

- `npm run qualify` processes all 20 companies in ~47 s (~64k tokens): 11 qualified, 7–8 disqualified, 1–2 insufficient evidence depending on the run.
- 104/104 citations verified against the retrieved chunks; JSON valid on first try 19/19; email drafts 54–78 words, facts traceable to the KB.
- Gridwise → `insufficient_evidence` without a model call. Velto Trade (prompt injection) → flagged, scored 10 for the right reason (fewer than 20 employees).
- `npm run record` saved `fixtures/recordings.json` (1.1 MB). `npm run demo` replays it with no keys and reproduces the recorded run exactly.

Known quality problems (baseline for Phase 3, not fixed yet on purpose):

- Over-scoring: Tessaro (locked into a competitor contract) 62–74, Ferro & Figli (acceptable volume only) 88–92, Nordhafen (60 employees, no native ERP) 78–85.
- Pampas Coffee Co (Argentina) came back `insufficient_evidence` in one run: the KB says "headquarters **and** operations outside Europe" and the CSV only has `country`.
- Scores vary run to run (Tessaro 74 → 62 → 65).

## Next exact step

Phase 3: write ≥15 eval cases in `evals/cases.json` (expected band/status + expected source docs), build `npm run eval` (band accuracy, retrieval recall@k, citation validity, JSON validity), run it to get the baseline, then fix the problems above (scoring rubric in the prompt, KB wording) and run again. Publish both runs.

## Done when (Phase 3)

`npm run eval` prints the four metrics and saves a report in `evals/reports/`; the README-ready comparison of baseline vs improved run exists.
