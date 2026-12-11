# gtm-rag-agent

> Personal portfolio project — not a production system. All companies, people and products in this repo are fictional.

A CLI agent that takes a list of companies, qualifies each one against a B2B product's knowledge base using retrieval-augmented generation (RAG), and drafts a first outreach email, with every claim cited to the source text and an eval harness measuring how often it gets things right.

**Status:** retrieval, qualification, email drafts, evals, Clay CSV input and the HubSpot adapter work. The full README comes next. See [docs/plan.md](docs/plan.md).

Try it without any API key (replays recorded responses):

```bash
npm install
npm run demo
```

## Evaluation

**Setup.** 34 cases in [evals/cases.json](evals/cases.json), each run 3 times because the model is not deterministic (102 runs per evaluation).

- **Expected outcomes come from the knowledge base**, not from model output. Each case states its rationale and was committed before the first eval run.
- **20 dev cases** are the companies in `data/companies.csv`, which I saw while building.
- **14 holdout cases** were written at the same time and meant to stay out of tuning. That held for the calibration step but not for the retrieval fix (see [caveats](#read-these-numbers-with-care)).
- Hard cases include hard and soft disqualifiers, missing data, non-core countries, and two prompt injections: one pushing the score up, one pushing it down.

| Metric | Baseline | + calibration | + retrieval fix |
|---|---|---|---|
| **Label accuracy, all runs** | **80%** | **89%** | **99%** |
| — dev cases | 83% | 87% | 100% |
| — holdout cases | 76% | 93% | 98% |
| Cases correct in all 3 runs | 26/34 | 29/34 | 33/34 |
| Retrieval recall (needed chunks sent to the model) | 90% | 89% | 95% |
| Citation validity (quote found in the cited chunk) | 100% | 100% | 100% |
| JSON valid on first try | 100% | 100% | 100% |
| Consistency (same label in every run) | 91% | 88% | 94% |
| Emails ≤ 120 words | 100% | 100% | 100% |

Full reports: [baseline](evals/reports/baseline.md) · [after calibration](evals/reports/after-calibration.md) · [after retrieval fix](evals/reports/after-retrieval-fix.md).

### What changed between runs

**Baseline → calibration.** In the baseline, mechanics were perfect (100% valid citations and JSON), but judgments were too generous in two ways:

- Criteria the knowledge base calls only "acceptable" were still scored as strong fits. Examples: 900–1,500 invoices a month, or an ERP that needs CSV import.
- Soft disqualifiers did not lower the score. For example, a company locked into a competitor's contract still got 67–78.

The fixes stayed generic, with nothing written for a specific case:

- The prompt got a scoring procedure written in the knowledge base's own terms: hard disqualifier → 0–20; soft disqualifier → 20–39 (nurture); any criterion only partly met → 40–69; high only when every known criterion fits and a strong-fit level or buying signal is present.
- The model now lists `soft_disqualifiers`, and the code caps the score at 39 when any apply, the same way it already capped hard disqualifiers at 20.
- Retrieval asks one question per criterion. Volume and systems used to be blended into a single query, so for one company the volume and systems chunks were never retrieved.
- Two knowledge-base sentences were clarified. "Soft disqualifiers lower the score but do not exclude" contradicted the per-item "nurture instead of outreach" rules. "Headquarters *and* operations outside Europe" was ambiguous when the data has only a country.

Holdout accuracy rose from 76% to 93%. But a new regression appeared: companies in non-core EU countries were now scored high (`dev-ostrava` and `holdout-sweden`).

**Calibration → retrieval fix.** Recall showed why: for those companies, the country chunk dropped from 100% to 0%. The new queries found more similar chunks, and the merge kept only the global top results, which pushed the country criterion out. Two fixes followed:

- Each query now keeps its best chunk before the remaining slots are filled by similarity.
- The prompt now includes today's date. Without it, the rule "more than 12 months left on the contract" cannot be applied, and that case flipped between high, low and "insufficient".

### Read these numbers with care

- **The final holdout number is not independent.** The regression that led to the retrieval fix showed up in a holdout case (`holdout-sweden`), and I looked at it to diagnose the problem. So the holdout was used to decide a change, and the 98% after the retrieval fix is partly a tuned number. The cleanest holdout measurement is **76% → 93%**, from before that fix. A truly independent check needs new cases written after this round.
- **The test set is small and I wrote it**, along with the knowledge base and the fixes. The holdout split limits overfitting but does not remove that author bias. 99% on 34 hand-written cases is not 99% on real leads.
- **The knowledge base is short, clean and fictional.** Real sales playbooks are longer and contradict themselves more.
- **Variance remains.** One holdout case is still wrong in 1 of 3 runs, and scores inside a band vary by up to ~10 points between runs.
- **The out-of-Europe failure seen once during development did not reproduce in the baseline** (3/3 correct), so I fixed the wording but cannot claim a measured improvement there.
- **Valid citations are not correct judgments.** The baseline had 100% valid citations and 80% accuracy. Grounding and calibration need separate metrics.

## Clay and HubSpot

```bash
npm run qualify -- --input data/clay-export.csv   # a Clay table export works as input
npm run crm                                       # push qualified results to HubSpot
npm run crm -- --dry-run                          # show what would be pushed, send nothing
```

`npm run crm` reads `out/results.json` and pushes **qualified companies only**. For each one it creates or updates the company, matched by domain (or by exact name when there is no website), then adds a note with the score, reasoning, cited sources and the email draft. The email is never sent. Without `HUBSPOT_SERVICE_KEY`, in demo mode or with `--dry-run`, nothing is sent and `out/results.csv` / `out/results.json` serve as the export for any CRM.

### What was tested for real

- **Clay, Free plan: CSV import and export only.**
  - I imported `data/companies.csv` into a Clay table and exported it back as CSV ([data/clay-export.csv](data/clay-export.csv)): same six columns, every field quoted, no trailing newline.
  - It loads to exactly the same companies as the original, and the keyless demo produces a byte-identical `results.json` from it.
  - **No webhook, HTTP API or enrichment was used or tested**: Clay lists webhooks and HTTP API on paid plans (Growth and up).
  - Renamed column headers (e.g. `Company Name` → `company_name`) are handled by unit tests only, not by a real export.
- **HubSpot, free CRM account, service key with two scopes** (`crm.objects.companies.read`, `crm.objects.companies.write`).
  - HubSpot no longer lets you create legacy private apps (since 2026-10-26), so the adapter uses a service key, sent the same way as a Bearer token.
  - `npm run crm` created one company, updated an existing one found by domain, and added an associated note to each. Notes worked without any notes-specific scope.
  - Unit tests cover the request shapes, the 429 retry and error messages with a fake `fetch`; CI never calls HubSpot.
- **Limitation seen live:** HubSpot search is eventually consistent. Syncing a company a few seconds after it was created or changed can miss it and create a duplicate. When duplicates exist, the adapter always updates the oldest record. Each run adds a new note, one per qualification run.

## License

MIT
