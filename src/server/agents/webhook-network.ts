import { lookup } from "node:dns/promises";
import { request } from "node:https";
import { BlockList, isIP } from "node:net";

const privateV4 = new BlockList();
for (const [ip, bits] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16],
  ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.168.0.0", 16],
  ["198.18.0.0", 15], ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 3],
] as const) privateV4.addSubnet(ip, bits);
const publicV6 = new BlockList();
publicV6.addSubnet("2000::", 3, "ipv6");
const reservedV6 = new BlockList();
for (const [ip, bits] of [["2001::", 23], ["2001:db8::", 32], ["2002::", 16], ["3fff::", 20]] as const) {
  reservedV6.addSubnet(ip, bits, "ipv6");
}

function isPublic(address: string) {
  const family = isIP(address);
  if (family === 4) return !privateV4.check(address);
  return family === 6 && publicV6.check(address, "ipv6") && !reservedV6.check(address, "ipv6");
}

export function webhookUrl(value: string) {
  const url = new URL(value);
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (url.protocol !== "https:" || url.port || url.username || url.password || url.hash ||
      (isIP(host) ? !isPublic(host) : !host.includes(".") || /(?:\.|^)(?:localhost|local)\.?$/i.test(host))) {
    throw new Error("Use a public HTTPS webhook URL without credentials or a fragment.");
  }
  return url;
}

export function sendWebhook(url: string, body: string, headers: Record<string, string>): Promise<number> {
  const target = webhookUrl(url);
  return new Promise((resolve, reject) => {
    const outgoing = request(target, {
      method: "POST",
      headers: { ...headers, "Content-Length": Buffer.byteLength(body) },
      signal: AbortSignal.timeout(4_000),
      lookup(host, options, done) {
        // Pin the address used by this connection to the validated lookup result.
        void lookup(host, { all: true }).then((addresses) => {
          if (!addresses.length || addresses.some(({ address }) => !isPublic(address))) {
            done(new Error("The webhook host did not resolve to public addresses."), "", 0);
          } else if (options.all) {
            done(null, addresses);
          } else {
            const [{ address, family }] = addresses;
            done(null, address, family);
          }
        }, (error: Error) => done(error, "", 0));
      },
    }, (response) => {
      resolve(response.statusCode ?? 0);
      response.destroy();
    });
    outgoing.on("error", reject);
    outgoing.end(body);
  });
}
