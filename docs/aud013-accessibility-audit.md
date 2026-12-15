# AUD-013 accessibility and visual audit

Audit date: 15 December 2026. Status: approved fixes implemented; completion review pending. All browser data was synthetic and the PostgreSQL databases were disposable.

## Method and coverage

- An opt-in Playwright/axe evidence collector visited 28 route entries at 1280×800 and 390×844, producing 56 screenshots and an axe report. It covered role entrances, careers (including Bangla), candidate portal, dashboard, employee directory, attendance, leave, exit, hiring, Agent Studio, inbox, reports, settings and employee-portal routes. The authenticated matrix used a Super Admin account; two entries redirected to their role-specific destinations.
- Axe used WCAG 2 A/AA and 2.1 A/AA tags, including `label-content-name-mismatch`. The page-level document-width check found no horizontal document overflow, but it did not detect nested scrolling containers. A separate mobile table inspection found the issue below.
- A keyboard-only mobile employee sign-in reached the portal; the menu was reachable by Tab, opened with Enter, closed with Escape, and returned focus to its trigger. A desktop account menu also opened and closed with keyboard input. This is not a keyboard review of every route and dialog.
- The existing empty-company setup journey passed, including a refused database connection and subsequent successful setup. A synthetic invalid sign-in displayed a `role=alert` error; a pending sign-in state was also captured. Other page-specific empty, loading and failure states were not exhaustively exercised.
- Chromium reported the bundled Noto Sans Bengali font for the Bengali careers heading. The existing Bangla Agent Studio, keyboard and axe test passed. Linguistic accuracy has not been reviewed by a native speaker.

## Findings and approved fixes

1. **Desktop account-menu name mismatch — fixed.** On 21 authenticated desktop views, the account button visibly contained the person's name and title but its accessible name was only “Account menu”. The accessible name now contains the visible text and localized menu description; collapsed mode retains its concise label. The hiring axe test no longer disables `label-content-name-mismatch`.
2. **Mobile table scrolling not keyboard reachable — fixed in the three approved views.** At 390px, the employee, attendance and hiring tables extended beyond the visible area without a keyboard-reachable scroll region. Each now has a named focusable region and a localized mobile scrolling cue. Focused browser tests reach each region with Tab and move it with ArrowRight.

## Evidence and limits

The evidence collector's pre-fix JSON and synthetic screenshots are in `/private/tmp/orqestra-aud013-evidence/` and the final post-fix capture is under `/private/tmp/orqestra-aud013-final/` for this session. They are temporary artifacts, not checked into Git. The final report contains 56 visits, no recorded visit errors and no axe violations; the focused tests separately verified keyboard scrolling and the account button. A first post-fix pass reported a mobile new-job scrollable-region violation while the page was still streaming; it did not reproduce after the form rendered. Some initial screenshots were also captured before streamed content settled, so the initial matrix is not complete evidence for every page. The collector now waits for content, including the new-job field, before scanning.

No other axe violations were reported in this specific static matrix. That is not a claim of full WCAG compliance: screenshots, contrast tooling, two viewport sizes and sampled keyboard journeys cannot establish accessibility of every state, browser, zoom level, assistive technology or page. Chromium's dev overlay appears in some screenshots. The automated screenshots do not substitute for a native Bangla speaker or assistive-technology review.
