// Used by `tauri dev` (beforeDevCommand): makes sure the web app is running on port 3000.
// If something already answers there, it does nothing and exits; otherwise it starts
// `next dev` and keeps it running until Tauri stops it.
import { spawn } from "node:child_process";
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

console.log(`[orqestra] starting the web app on port ${PORT}`);
const child = spawn("npx", ["next", "dev", "--hostname", "127.0.0.1", "-p", String(PORT)], { stdio: "inherit" });
const stop = () => child.kill("SIGTERM");
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
process.on("exit", stop);
child.on("exit", (code) => process.exit(code ?? 0));
