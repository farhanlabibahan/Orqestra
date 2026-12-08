# Fonts

Primary family: **micro1** (design.md section 4).

Place the licensed font file here as `micro1.woff2`. `src/app/globals.css`
loads it from `/fonts/micro1.woff2`. Until the file exists, the browser uses
the next family in the stack (Inter if installed, then Noto Sans Bengali,
then the system font), so the app still works.

Do not load fonts from a font service: the desktop app must work offline.
