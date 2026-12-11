# restart.md

## Where we stopped

Phase 4 is done.

- **Clay:** a real Free-plan CSV export (`data/clay-export.csv`) loads to the same companies as `data/companies.csv`; the keyless demo gives an identical `results.json` from it. No webhook or API (paid plans only).
- **HubSpot:** `npm run crm` pushes qualified results from `out/results.json`: upsert company (by domain, else exact name; oldest record wins on duplicates) and add an associated note. Auth is a service key (`HUBSPOT_SERVICE_KEY`) with `crm.objects.companies.read/write` only. Tested live: one create, one update, notes associated. Without a key, in demo mode or with `--dry-run`, nothing is sent.
- Evals (Phase 3) are unchanged; see README.

## Next exact step

Phase 5: full README (problem, Mermaid diagram, real demo input/output, how to run, eval results, trade-offs, limitations), GitHub Actions running typecheck + tests without keys, and a secret/personal-data scan of the whole git history. Then the final checks and deliverables (one-line description, tags, CV bullets, interview Q&A).

## Done when (Phase 5)

CI is green on a clean checkout without keys, the README stands on its own for a reviewer, and the history scan finds no secrets or personal data.
