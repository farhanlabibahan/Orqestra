# A-11 Data rights (M17)

PRD rows: FR-M17-01 (export), FR-M17-02 (anonymise), FR-M17-03 (retention job, event per run), FR-M17-04 (withdrawal), NFR-11, NFR-12.
FR-M17-05 (correction request) is not built: the PRD marks it TBD (OQ-09).

## Files
- `src/lib/retention.ts` - `RETENTION_MONTHS = 12`, `WITHDRAWAL_GRACE_DAYS = 7`, placeholders, and `decideRetention`. Automatic anonymisation starts on or after seven full days, when the scheduler runs.
- `src/server/rights-core.ts` - pure: `buildExportBundle`, `planAnonymisation`, `anonymiseWithStore`, `runRetentionWithStore`.
- `src/server/rights.ts` - Prisma/storage wrapper. The old stub folder `src/server/rights/index.ts` was removed (same import path).
- `src/app/api/cron/retention/route.ts` - bearer `CRON_SECRET` (same as the agents route) or `x-cron-secret` header.
- `src/app/api/data/export/route.ts` - `GET ?applicationId=` or `?candidateId=`, JSON attachment, Owner/Admin.
- `src/app/(app)/settings/data/{page,actions}.ts(x)`, `src/components/data/{DataRights,RunRetention}.tsx`.
- Tests: `src/lib/retention.test.ts`, `src/server/rights-core.test.ts`, `src/server/rights-integration.test.ts` (placeholder, skipped without TEST_DATABASE_URL).

## Functions (src/server/rights.ts)
- `exportApplicationData(applicationId, options?)`, `exportCandidateData(candidateId, options?)` -> bundle `orqestra.data-export.v1`. Emits `data.exported`.
- `startAnonymisation(target: string | {applicationId} | {candidateId}, options?)` -> result. Emits `data.anonymised`. Idempotent.
- `withdrawConsent(applicationId, options?)` sets `withdrawnAt` and emits `consent.withdrawn`; scheduled retention anonymises after the grace period. An explicit administrator anonymisation remains immediate.
- `runRetention(options = {system:true})` -> `{considered, anonymised, candidates}`; emits `retention.run`. `runRetentionNow()` is the guarded admin variant.
- `options = { system: true }` skips the role check (cron, candidate portal). Otherwise Owner/Admin is required.

## Behaviour decisions
- Anonymisation is per candidate: all of their applications are wiped, because the candidate row is shared.
- Kept: stage, stageChangedAt, source, consent records, events, document/evaluation/scorecard/interview rows, criterion label/status, reason codes. Removed: name, email (-> `anon-<id>@anonymised.invalid`), phone, resume files, Document.text, chunks, filenames, evaluation text and quotes, scorecard/interview notes, free-text rejection reasons, offer amount.
- Retention: a candidate is due when consent was withdrawn on any application, or all their applications are REJECTED (includes withdrawn_by_candidate) and the last stage change is 12+ months old.
- Export "sensitive" notes: the schema has no flag, so notes starting with `[sensitive]` or `[internal]` are omitted. Staff user ids and non-whitelisted event meta are never exported.
