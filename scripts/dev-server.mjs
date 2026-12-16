// Used by `tauri dev` (beforeDevCommand): makes sure the web app is running on port 3000.
// If something already answers there, it does nothing and exits; otherwise it starts
// `next dev` and keeps it running until Tauri stops it.
import { spawn, spawnSync } from "node:child_process";
import net from "node:net";

const PORT = Number(process.env.PORT ?? 3000);

function listening() {
  return new Promise((resolve) => {
    const s = net.connect({ port: PORT, host: "127.0.0.1" });
    s.once("connect", () => (s.destroy(), resolve(true)));
    s.once("error", () => resolve(false));
  });
}

if (await listening()) {
  console.log(`[orqestra] web app already running on port ${PORT}`);
  process.exit(0);
}

// Prisma 7 does not regenerate its client on install, and this launcher bypasses the
// npm "predev" hook, so regenerate here: a client left over from an older schema
// fails at runtime (for example "Unknown argument authVersion" at sign-in).
const generated = spawnSync("npx", ["prisma", "generate"], { stdio: "inherit" });
if (generated.status !== 0) {
  console.error("[orqestra] prisma generate failed; not starting the web app");
  process.exit(generated.status ?? 1);
}

console.log(`[orqestra] starting the web app on port ${PORT}`);
// Same as `npm run dev`: the desktop app is a local installation, so it may choose its local
// database and reach AI services on this computer (issues #8, #12). The server still checks
// that each request is a development request from loopback before allowing either.
const env = { ...process.env, ORQESTRA_LOCAL_SETUP: process.env.ORQESTRA_LOCAL_SETUP ?? "1" };
const child = spawn("npx", ["next", "dev", "--hostname", "127.0.0.1", "-p", String(PORT)], { stdio: "inherit", env });
const stop = () => child.kill("SIGTERM");
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
process.on("exit", stop);
child.on("exit", (code) => process.exit(code ?? 0));
