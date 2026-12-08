# Fonts

Typefaces as used by Micro (micro.so and the Micro AI product):

| File | Family | Used for |
|---|---|---|
| `haffer-regular.woff2` (400) | Haffer | Interface and body text |
| `haffer-semibold.woff2` (600) | Haffer | Labels, headings |
| `haffer-bold.woff2` (700) | Haffer | Headings |
| `perfectly-nineties-regular.woff2` (400) | Perfectly Nineties | Display headlines (setup, sign-in) |

Haffer is by Martin Vácha for Displaay Type Foundry; Perfectly Nineties is by Jen Wagner Co. Both are commercial typefaces: buy or confirm a licence that covers a commercial web and desktop app before shipping, then copy the licensed files here under these names.

Until the files exist, the browser uses the fallbacks in `src/app/globals.css` (Noto Sans Bengali, then the system font), so the app still runs.

Do not load fonts from a font service: the desktop app must work offline.
