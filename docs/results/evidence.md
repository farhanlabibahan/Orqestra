# Evidence evaluation (FR-M11-03)

Owner: Person C. Source: `evals/results/evidence-2026-12-11.json`. How to run it: `evals/evidence/README.md`.

| Metric | Result | Target | Notes |
|---|---|---|---|
| Quote precision | 100 % (24 of 24) | at least 95 % | Mock model, which copies its quotes from the source by construction |
| Support agreement | 62.8 % | at least 85 % | Measured against the designed labels, **not** two human markers. Not a number to quote |
| Fabrication before the check | 0 % | under 5 % | Mock |
| Shown as sourced but not in the text | 0 | 0 | Guaranteed by the core for any model |

Date: 11 Dec 2026. Provider: mock. Prompt: `evaluate-v1`. Set: 30 synthetic résumés, 10 mixed Bangla, one role with 6 criteria.

Still to do before these numbers can go in the pitch: two team members mark `evals/evidence/labels.json`, and the run is repeated with the production model. Until then, say "not yet measured" for a real model.
