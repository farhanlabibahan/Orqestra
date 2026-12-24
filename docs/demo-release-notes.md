# Showcase notes and known limits

As of 23 December 2026, this is a showcase assessment, not a production-readiness claim. Run the showcase with the mock AI explicitly configured and confirm the active provider on the model card and Agent Studio. A recruiter makes hiring decisions; the optional Best evidence first view orders applicants using evidence checks, AI interview assessments and interviewer scorecards, so model output can affect that order.

- The 22 December mock compiler run (`compile-agent-v3`) measured 93.33% valid specs on its dataset. A separate historical local Ollama `qwen3.5:9b` run measured 100%. Neither number establishes current production performance or fairness.
- The evidence and bias results are mock-only. The 15 December mock evidence agreement was 62.8% against designed labels, not independent human marks. All 180 evidence rows still need two independent human markers, and real-model evidence and bias runs remain outstanding. The mock bias result passes by construction.
- The k6 load test has not been run in the full planned scenario. Say “load test planned.”
- A candidate correction-request workflow has not been specified or built. Deletion retries depend on the scheduler and the original storage mount.
- Interview rescheduling, cancellation, automatic reminders and per-round scorecards remain unsupported. Email service acceptance does not prove delivery, and retries can duplicate a message.
- Commercial OIDC, production email, public HTTPS webhook delivery and independent clean-machine deployment remain unverified. A synthetic webhook status in the UI does not verify the delivery worker.
- Automated keyboard and axe checks of six showcase routes at desktop and mobile widths passed on 24 December, including the Agent Studio label fix; these are not a full WCAG, screen-reader or native Bangla-speaker review. See [accessibility audit](aud013-accessibility-audit.md).
- Session revocation is checked against the database on every authenticated request; latency depends on the database connection.
- The 24 December production-only npm audit reported no vulnerabilities; the full audit reported two high-severity entries for Prisma's pinned `mysql2` dependency (GHSA-f763-mv98-7rv9). The app uses PostgreSQL, but the runtime image includes development dependencies and complete non-reachability is not established. Resolve or formally assess this before production.

Detailed results and historical limitations: [showcase readiness](showcase-readiness-2026-12-15.md). Current task status: [two-day plan](2-day-finish-plan.md).
