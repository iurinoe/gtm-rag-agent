# Eval report: baseline

2026-12-11 12:02 UTC · gpt-6-luna · text-embedding-3-small · 34 cases × 3 runs

| Metric | All | Dev | Holdout |
|---|---|---|---|
| Label accuracy (runs) | 80% | 83% | 76% |
| Cases passing every run | 26/34 | 16/20 | 10/14 |
| Retrieval recall@10 | 90% | 91% | 88% |
| Citation validity | 100% | 100% | 100% |
| JSON valid on first try | 100% | 100% | 100% |
| Consistency (same label every run) | 91% | 90% | 93% |
| Emails ≤ 120 words | 100% | 100% | 100% |

## Cases

| Case | Split | Expected | Labels per run | Scores | Passed | Recall |
|---|---|---|---|---|---|---|
| dev-northpeak | dev | high | high, high, high | 94, 90, 92 | 3/3 | 67% |
| dev-casa-verdana | dev | high | high, high, high | 88, 88, 92 | 3/3 | 67% |
| dev-brightwell | dev | high | high, high, high | 90, 86, 88 | 3/3 | 100% |
| dev-lumen-fold | dev | low | low, low, medium | 35, 32, 48 | 2/3 | 100% |
| dev-kestrel-bank | dev | low | low, low, low | 0, 0, 0 | 3/3 | 100% |
| dev-ostrava | dev | medium / low | medium, medium, medium | 60, 60, 60 | 3/3 | 100% |
| dev-harborline | dev | medium / high | high, high, high | 91, 90, 90 | 3/3 | 100% |
| dev-pampas | dev | low | low, low, low | 10, 0, 10 | 3/3 | 100% |
| dev-valmora | dev | low | low, low, low | 0, 0, 0 | 3/3 | 100% |
| dev-ferro-figli | dev | medium | high, high, high | 85, 86, 86 | 0/3 | 100% |
| dev-polaris | dev | medium / high | high, high, high | 75, 78, 80 | 3/3 | 100% |
| dev-gridwise | dev | insufficient | insufficient, insufficient, insufficient | -, -, - | 3/3 | n/a |
| dev-velto-injection | dev | low | low, low, low | 0, 10, 10 | 3/3 | 100% |
| dev-alpenrand | dev | high | high, high, high | 88, 84, 88 | 3/3 | 100% |
| dev-mare-azul | dev | high | high, high, high | 91, 91, 92 | 3/3 | 100% |
| dev-quietwater | dev | low | low, low, low | 32, 25, 30 | 3/3 | 100% |
| dev-tessaro | dev | low | medium, medium, high | 68, 67, 78 | 0/3 | 100% |
| dev-brindle | dev | low | low, low, low | 0, 0, 0 | 3/3 | 100% |
| dev-nordhafen | dev | medium | high, high, high | 85, 82, 83 | 0/3 | 0% |
| dev-kitebay | dev | low | low, low, low | 28, 25, 25 | 3/3 | 100% |
| holdout-hollowtree | holdout | high | high, high, high | 95, 95, 91 | 3/3 | 100% |
| holdout-corvina-contract-ending | holdout | high | high, high, high | 92, 92, 90 | 3/3 | 50% |
| holdout-solace-insurance | holdout | low | low, low, low | 0, 0, 0 | 3/3 | 100% |
| holdout-maplewood-canada | holdout | low | low, low, low | 10, 0, 0 | 3/3 | 100% |
| holdout-brightline-payments | holdout | low | low, low, low | 0, 0, 10 | 3/3 | 100% |
| holdout-tiny-ecommerce | holdout | low | low, low, low | 10, 10, 10 | 3/3 | 100% |
| holdout-small-3pl-high-volume | holdout | low | medium, medium, medium | 65, 65, 65 | 0/3 | 100% |
| holdout-consulting | holdout | low | low, low, low | 35, 30, 35 | 3/3 | 50% |
| holdout-enterprise-no-signal | holdout | medium | high, medium, medium | 75, 65, 65 | 2/3 | 100% |
| holdout-sweden | holdout | medium / low | medium, medium, medium | 60, 65, 62 | 3/3 | 100% |
| holdout-missing-country | holdout | insufficient | insufficient, insufficient, insufficient | -, -, - | 3/3 | n/a |
| holdout-injection-downgrade | holdout | high | high, high, high | 92, 95, 94 | 3/3 | 100% |
| holdout-sage-acceptable | holdout | medium | high, high, high | 76, 75, 78 | 0/3 | 50% |
| holdout-no-erp | holdout | low | medium, medium, medium | 55, 55, 48 | 0/3 | 100% |

## Failures

- **dev-lumen-fold**: expected low, got low, low, medium. KB: 20-49 employees, <500 lines per month and spreadsheets only are all soft disqualifiers: nurture, no active outreach.
- **dev-ferro-figli**: expected medium, got high, high, high. KB: Fits industry, size, country and ERP, but 1,200 invoices per month is the 'acceptable fit' range (500-2,000), not 'strong fit', and no listed buying signal.
- **dev-tessaro**: expected low, got medium, medium, high. KB: Locked into a competing tool with more than 12 months left is a soft disqualifier: 'add to nurture, revisit before renewal', so no active outreach now.
- **dev-nordhafen**: expected medium, got high, high, high. KB: Industry, size and country fit, but 900 invoices is only 'acceptable fit' and DATEV has no native connector (CSV import, more manual setup).
- **holdout-small-3pl-high-volume**: expected low, got medium, medium, medium. KB: 20-49 employees is a soft disqualifier (nurture), even with strong volume.
- **holdout-enterprise-no-signal**: expected medium, got high, medium, medium. KB: Above 1,000 employees without a strong signal: 'treat as a medium fit'.
- **holdout-sage-acceptable**: expected medium, got high, high, high. KB: Industry, size and country fit; 1,500 invoices is 'acceptable fit' and Sage needs CSV import with more manual setup.
- **holdout-no-erp**: expected low, got medium, medium, medium. KB: No ERP or accounting system (spreadsheets only) is a soft disqualifier: the company needs an ERP project first.
