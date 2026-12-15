# Evidence evaluation (FR-M11-03, Plan 9.2)

Owner: Person C.

- `dataset.ts` builds 30 synthetic résumés for one role ("Customer Support Team Lead", the 6 demo criteria). Names and contact details are removed. 10 mix Bangla and English and name local universities. Each one is built from sentences that support a criterion, look related but do not support it, or say nothing about it.
- `labels.json` has one row per résumé and criterion (180 rows), with `markerA` and `markerB`.
- `run.ts` sends each résumé through the production path: redaction, `runTask('evaluate')`, and the core's status derivation.

## Run

```bash
npx tsx evals/evidence/run.ts            # print the metrics (AI_PROVIDER, default mock)
npx tsx evals/evidence/run.ts --write    # also write a uniquely named dated result
```

The script exits with an error if anything is shown as sourced when its quote is not in the source. That guarantee comes from the core, not the model. It does not fail merely because agreement against designed labels misses the human-marking target. Use `--out-dir=/absolute/path` with `--write` to store results elsewhere.

## Human marking (still to do)

Two team members each mark every row on their own, without looking at the model's output or at each other's marks. Use `true` when the résumé shows evidence for the criterion and `false` when it does not. Write the marks into `markerA` and `markerB` in `labels.json`, then run the script again with `--write`.

Until both markers are filled in, support agreement is measured against the `designed` labels, which record what each résumé was written to contain. The result file says which source was used (`labelSource`). Do not quote that number as human agreement.

## Metrics and targets (PRD 2.2)

| Metric | Definition | Target |
|---|---|---|
| Quote precision | Returned quotes that pass the verbatim check | At least 95 percent |
| Support agreement | Agreement with the two human markers per criterion | At least 85 percent |
| Fabrication rate | Quotes absent from the source before the check | Under 5 percent, and 0 shown as sourced after it |

The mock provider always copies its quote from the source, so its quote precision is 100 percent by construction. Its agreement is low because it only matches the first three words of a criterion label. Measure a real provider before quoting any number.
