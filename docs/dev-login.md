# Local developer sign-in

Run `npx --no-install tsx scripts/dev-login.ts` from the repo root, then open `http://127.0.0.1:3301/dev-login`. Pick **Super Admin**, **Admin**, or **Employee**. Return to that page to switch roles without typing a password.

The launcher requires a working local PostgreSQL connection with permission to create databases. It creates and seeds `orqestra_dev_login` only on the first run, then reuses the data. It does not seed or migrate the office database. The dev server uses separate storage, sessions, and secrets, with mock AI and no configured outbound email or SSO.

This shortcut is disabled in production and on the normal office server. It requires the dedicated local launcher configuration and a same-origin POST; do not expose port 3301 through a tunnel or proxy.
