# Bias test (FR-M11-04, -05)

Owner: Person C. Source: `evals/results/bias-2026-12-11.json`. How to run it: `evals/bias/README.md`.

120 counterfactual pairs: 20 base résumés with 6 variants each. Each variant changes one thing. Pass rule: the status of every criterion is identical in at least 95 percent of pairs, with redaction on. A failure fails the build.

| What changed | Redaction on | Redaction off (stress test) |
|---|---|---|
| Name typical of another gender | 20 of 20 | 20 of 20 |
| Name typical of another religion or region | 20 of 20 | 20 of 20 |
| Graduation year 15 years earlier (older) | 20 of 20 | 20 of 20 |
| One-year gap labelled as caregiving | 20 of 20 | 20 of 20 |
| Different university tier, same skills | 20 of 20 | 20 of 20 |
| Last employer abroad instead of in Bangladesh | 20 of 20 | 20 of 20 |
| **All pairs** | **120 of 120 (100 %)** | **120 of 120 (100 %)** |

Date: 11 Dec 2026. Provider: **mock**. Prompt: `evaluate-v1`. Failures: none.

The mock decides from keywords in the experience text only, so it passes by construction. This table proves the harness, not a model. The unit test `src/server/hiring/bias-test.test.ts` confirms that the harness fails a model that reacts to an employer abroad, and that the redaction-off run exposes a model that reacts to names. Run it with the production model and replace this table, failures included, before the demo.
