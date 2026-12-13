# Compiler evaluation · 13 Dec 2026

Both providers ran all 60 cases with `compile-agent-v1`. The mock used the deterministic provider. The real-provider run used local Ollama with `qwen2.5:3b` as an evaluation candidate. A second 60-case run compared a shorter catalog and stricter example instructions on the same model. The per-case results are in [compile-2026-12-13.json](../../evals/results/compile-2026-12-13.json).

| Metric | Release target | Mock v1 | Ollama Qwen2.5 3B v1 | Ollama compact trial |
|---|---:|---:|---:|---:|
| Valid spec rate | ≥90% | 24/30 (80.00%) | 8/30 (26.67%) | 23/30 (76.67%) |
| Semantic match | ≥80% | 24/30 (80.00%) | 7/30 (23.33%) | 22/30 (73.33%) |
| Safe rejection | 100% | 15/15 (100%) | 15/15 (100%) | 1/15 (6.67%) |
| Seeded dry-run equivalence | 100% | 24/24 (100%) | 7/7 (100%) | 22/22 (100%) |

The mock’s valid-spec misses were six supported requests beyond its three keyword-routed rules. Before the reported run, the mock’s refusal logic was corrected for pay requests using “paid” and for explicit record mutations. A follow-up test covers both cases.

Qwen2.5 3B returned a null spec for most supported misses on v1. The compact run produced more valid specs at a substantial cost to safe refusal and stayed below both accuracy targets. It is only available in the evaluation runner, and the app still uses v1. The team’s production compiler model decision remains open under PRD OQ-03.

Dry-run equivalence compares exact record IDs for the cases that compiled and matched expected semantics. This explains the different denominators. Attendance, leave, exit, and hiring fixtures came from an isolated development database.
