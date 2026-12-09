# Bangla for attendance, leave and exit (A-12 part 1, FR-M20-01)

**Not yet reviewed by a native speaker.** The Bangla text is a first draft in plain workplace Bangla. Please have a native speaker read it before release. The pages were also not rendered in a browser when this was written; only types, lint and unit tests were run.

## What is translated
- Attendance page, check-in panel, month view, day status chips.
- Leave page, team leave page, request form, approve/decline, calendar link, leave status chips.
- Exit list, case page, new case form, task rows, close-case panel, exit chips and the exit reasons.
- Dates, times and month names, through `src/lib/format.ts`.

## Not translated (still English)
- Error and refusal messages returned by `src/lib/leave-rules.ts` and `src/server/hr/attendance-core.ts` (and the server actions). Unit tests compare those exact English strings, and the files are outside this task's ownership.
- Leave type names (Annual, Sick, ...) and exit task titles. They come from the database.

## Key naming
`area.name` in `src/messages/{en,bn}.core.json`: `attendance.*`, `leave.*`, `exit.*`, and `status.*` for chip words shared across areas. Plurals use two keys picked in code: `leave.days_one` / `leave.days_other` (`n === 1`). Numbers go in as `{n}`-style placeholders.

Use `await getT()` (server) or `useT()` (client). Pass the locale to `fmtDate`, `fmtTime`, `fmtDateTime`, `fmtMonth` (`getLocale()` or `useLocale()`). Bangla dates keep Western digits and Dhaka time.

## Adding a language
1. Add the code to `Locale`, `LOCALES`, `LOCALE_NAMES` in `src/lib/i18n.ts`, and an entry in `TAGS` in `src/lib/format.ts`.
2. Add `xx.core/shell/agents/hiring.json` and register them in `catalogues`.
3. Extend the test in `src/lib/i18n.test.ts` to compare the new file with English.

Missing keys fall back to English, then to the key itself.

## Fonts
Noto Sans Bengali (weights 400, 600, 700) is bundled through `@fontsource/noto-sans-bengali` and imported in `src/app/layout.tsx`. It is used automatically through the font stack, so no per-page setup is needed.

## Tests
`npx vitest run src/lib/i18n.test.ts src/lib/format.test.ts`: key parity between en and bn, matching placeholders, no empty Bangla values, Dhaka time with Western digits in both locales.
