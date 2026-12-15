# Evals

- `compile/` Person B: agent compile accuracy
- `evidence/` and `bias/` Person C
- `results/` retains historical `<eval>-<date>.json` files. New runs use a dated timestamp and unique ID; repeated runs never replace an earlier result. The model card reads the newest evidence and bias result, plus the latest compiler run per provider, model and prompt. A historical compiler file can contain multiple separately labelled reports.

For an isolated run, pass `--out-dir=/absolute/path` to any runner. The compiler always writes a result; evidence writes only with `--write`; bias writes with `--write` or when its pass rule fails. Synthetic inputs and the mock provider are the safe default. The compiler compares database dry runs only when `COMPILE_EVAL_DATABASE_URL` is set to an explicitly prepared disposable fixture database.
