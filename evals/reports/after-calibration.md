# Eval report: after-calibration

2026-12-11 12:06 UTC · gpt-6-luna · text-embedding-3-small · 34 cases × 3 runs

| Metric | All | Dev | Holdout |
|---|---|---|---|
| Label accuracy (runs) | 89% | 87% | 93% |
| Cases passing every run | 29/34 | 16/20 | 13/14 |
| Retrieval recall@10 | 89% | 92% | 85% |
| Citation validity | 100% | 100% | 100% |
| JSON valid on first try | 100% | 100% | 100% |
| Consistency (same label every run) | 88% | 80% | 100% |
| Emails ≤ 120 words | 100% | 100% | 100% |

## Cases

| Case | Split | Expected | Labels per run | Scores | Passed | Recall |
|---|---|---|---|---|---|---|
| dev-northpeak | dev | high | high, high, high | 90, 92, 88 | 3/3 | 100% |
| dev-casa-verdana | dev | high | high, high, high | 82, 82, 85 | 3/3 | 100% |
| dev-brightwell | dev | high | high, high, high | 85, 82, 80 | 3/3 | 100% |
| dev-lumen-fold | dev | low | low, low, low | 30, 30, 30 | 3/3 | 100% |
| dev-kestrel-bank | dev | low | low, low, low | 0, 0, 0 | 3/3 | 100% |
| dev-ostrava | dev | medium / low | high, high, high | 90, 90, 85 | 0/3 | 0% |
| dev-harborline | dev | medium / high | high, medium, medium | 75, 55, 60 | 3/3 | 100% |
| dev-pampas | dev | low | low, low, low | 0, 10, 0 | 3/3 | 100% |
| dev-valmora | dev | low | low, low, low | 10, 0, 0 | 3/3 | 100% |
| dev-ferro-figli | dev | medium | medium, medium, medium | 60, 60, 60 | 3/3 | 50% |
| dev-polaris | dev | medium / high | medium, medium, medium | 55, 60, 55 | 3/3 | 100% |
| dev-gridwise | dev | insufficient | insufficient, insufficient, insufficient | -, -, - | 3/3 | n/a |
| dev-velto-injection | dev | low | low, low, low | 0, 0, 0 | 3/3 | 100% |
| dev-alpenrand | dev | high | high, high, medium | 82, 77, 65 | 2/3 | 100% |
| dev-mare-azul | dev | high | medium, high, medium | 60, 78, 65 | 1/3 | 100% |
| dev-quietwater | dev | low | low, low, low | 30, 25, 30 | 3/3 | 100% |
| dev-tessaro | dev | low | high, low, insufficient | 72, 30, - | 1/3 | 100% |
| dev-brindle | dev | low | low, low, low | 0, 10, 0 | 3/3 | 100% |
| dev-nordhafen | dev | medium | medium, medium, medium | 60, 58, 60 | 3/3 | 100% |
| dev-kitebay | dev | low | low, low, low | 25, 25, 25 | 3/3 | 100% |
| holdout-hollowtree | holdout | high | high, high, high | 90, 90, 95 | 3/3 | 100% |
| holdout-corvina-contract-ending | holdout | high | high, high, high | 80, 78, 85 | 3/3 | 50% |
| holdout-solace-insurance | holdout | low | low, low, low | 0, 0, 0 | 3/3 | 100% |
| holdout-maplewood-canada | holdout | low | low, low, low | 0, 0, 10 | 3/3 | 100% |
| holdout-brightline-payments | holdout | low | low, low, low | 0, 0, 0 | 3/3 | 100% |
| holdout-tiny-ecommerce | holdout | low | low, low, low | 10, 0, 10 | 3/3 | 100% |
| holdout-small-3pl-high-volume | holdout | low | low, low, low | 35, 35, 35 | 3/3 | 100% |
| holdout-consulting | holdout | low | low, low, low | 25, 30, 25 | 3/3 | 50% |
| holdout-enterprise-no-signal | holdout | medium | medium, medium, medium | 55, 55, 55 | 3/3 | 100% |
| holdout-sweden | holdout | medium / low | high, high, high | 85, 85, 85 | 0/3 | 0% |
| holdout-missing-country | holdout | insufficient | insufficient, insufficient, insufficient | -, -, - | 3/3 | n/a |
| holdout-injection-downgrade | holdout | high | high, high, high | 92, 85, 90 | 3/3 | 100% |
| holdout-sage-acceptable | holdout | medium | medium, medium, medium | 60, 60, 58 | 3/3 | 100% |
| holdout-no-erp | holdout | low | low, low, low | 30, 30, 30 | 3/3 | 100% |

## Failures

- **dev-ostrava**: expected medium or low, got high, high, high. KB: Strong fit on industry, size and volume, but Czech Republic is outside the core country list: 'a medium fit at best'.
- **dev-alpenrand**: expected high, got high, high, medium. KB: Target industry, sweet-spot size, core country, native ERP; long close and a new CFO are listed buying signals.
- **dev-mare-azul**: expected high, got medium, high, medium. KB: Marketplace paying many sellers is a target industry; size, core country and native ERP fit; manual reconciliation is a buying signal; weekly payouts to 300 sellers exceed 1,200 lines per month.
- **dev-tessaro**: expected low, got high, low, insufficient. KB: Locked into a competing tool with more than 12 months left is a soft disqualifier: 'add to nurture, revisit before renewal', so no active outreach now.
- **holdout-sweden**: expected medium or low, got high, high, high. KB: Strong fit otherwise, but Sweden is outside the core country list: 'a medium fit at best'.
