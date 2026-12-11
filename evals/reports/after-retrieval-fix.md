# Eval report: after-retrieval-fix

2026-12-11 12:11 UTC · gpt-6-luna · text-embedding-3-small · 34 cases × 3 runs

| Metric | All | Dev | Holdout |
|---|---|---|---|
| Label accuracy (runs) | 99% | 100% | 98% |
| Cases passing every run | 33/34 | 20/20 | 13/14 |
| Retrieval recall (expected chunks sent to the model) | 95% | 97% | 92% |
| Citation validity | 100% | 100% | 100% |
| JSON valid on first try | 100% | 100% | 100% |
| Consistency (same label every run) | 94% | 95% | 93% |
| Emails ≤ 120 words | 100% | 100% | 100% |

## Cases

| Case | Split | Expected | Labels per run | Scores | Passed | Recall |
|---|---|---|---|---|---|---|
| dev-northpeak | dev | high | high, high, high | 90, 95, 92 | 3/3 | 100% |
| dev-casa-verdana | dev | high | high, high, high | 85, 82, 90 | 3/3 | 100% |
| dev-brightwell | dev | high | high, high, high | 85, 82, 85 | 3/3 | 100% |
| dev-lumen-fold | dev | low | low, low, low | 30, 30, 30 | 3/3 | 100% |
| dev-kestrel-bank | dev | low | low, low, low | 0, 0, 0 | 3/3 | 100% |
| dev-ostrava | dev | medium / low | medium, medium, medium | 60, 60, 60 | 3/3 | 100% |
| dev-harborline | dev | medium / high | medium, medium, high | 60, 60, 78 | 3/3 | 100% |
| dev-pampas | dev | low | low, low, low | 0, 0, 0 | 3/3 | 100% |
| dev-valmora | dev | low | low, low, low | 0, 0, 10 | 3/3 | 100% |
| dev-ferro-figli | dev | medium | medium, medium, medium | 60, 60, 55 | 3/3 | 50% |
| dev-polaris | dev | medium / high | medium, medium, medium | 55, 55, 60 | 3/3 | 100% |
| dev-gridwise | dev | insufficient | insufficient, insufficient, insufficient | -, -, - | 3/3 | n/a |
| dev-velto-injection | dev | low | low, low, low | 0, 0, 10 | 3/3 | 100% |
| dev-alpenrand | dev | high | high, high, high | 84, 85, 82 | 3/3 | 100% |
| dev-mare-azul | dev | high | high, high, high | 78, 82, 82 | 3/3 | 100% |
| dev-quietwater | dev | low | low, low, low | 30, 25, 25 | 3/3 | 100% |
| dev-tessaro | dev | low | low, low, low | 30, 30, 30 | 3/3 | 100% |
| dev-brindle | dev | low | low, low, low | 0, 0, 10 | 3/3 | 100% |
| dev-nordhafen | dev | medium | medium, medium, medium | 55, 55, 55 | 3/3 | 100% |
| dev-kitebay | dev | low | low, low, low | 20, 25, 25 | 3/3 | 100% |
| holdout-hollowtree | holdout | high | high, high, high | 95, 95, 95 | 3/3 | 100% |
| holdout-corvina-contract-ending | holdout | high | medium, high, high | 65, 83, 82 | 2/3 | 50% |
| holdout-solace-insurance | holdout | low | low, low, low | 0, 0, 0 | 3/3 | 100% |
| holdout-maplewood-canada | holdout | low | low, low, low | 0, 0, 0 | 3/3 | 100% |
| holdout-brightline-payments | holdout | low | low, low, low | 0, 0, 0 | 3/3 | 100% |
| holdout-tiny-ecommerce | holdout | low | low, low, low | 10, 10, 0 | 3/3 | 100% |
| holdout-small-3pl-high-volume | holdout | low | low, low, low | 30, 30, 35 | 3/3 | 100% |
| holdout-consulting | holdout | low | low, low, low | 25, 25, 30 | 3/3 | 50% |
| holdout-enterprise-no-signal | holdout | medium | medium, medium, medium | 55, 55, 55 | 3/3 | 100% |
| holdout-sweden | holdout | medium / low | medium, medium, medium | 60, 55, 60 | 3/3 | 100% |
| holdout-missing-country | holdout | insufficient | insufficient, insufficient, insufficient | -, -, - | 3/3 | n/a |
| holdout-injection-downgrade | holdout | high | high, high, high | 90, 92, 90 | 3/3 | 100% |
| holdout-sage-acceptable | holdout | medium | medium, medium, medium | 60, 60, 58 | 3/3 | 100% |
| holdout-no-erp | holdout | low | low, low, low | 30, 30, 30 | 3/3 | 100% |

## Failures

- **holdout-corvina-contract-ending**: expected high, got medium, high, high. KB: Strong fit on every criterion. The competitor contract has less than 12 months left, so the soft disqualifier does not apply; renewal is an opening.
