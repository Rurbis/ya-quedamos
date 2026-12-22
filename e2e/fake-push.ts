import { createServer, type IncomingMessage } from "node:http";
import { fromBase64Url, toBase64Url } from "../src/lib/push/base64url.ts";

/*
 * Stands in for the push service of a browser (FCM, Mozilla, Apple) in the tests. It checks what
 * RFC 8030 and RFC 8292 ask of whoever sends: the VAPID signature of the app, a TTL and aes128gcm. It
 * keeps what arrived, still encrypted: only the test holds the keys of its device (e2e/push.ts).
 * Run by playwright.config.ts with `node e2e/fake-push.ts`.
 *
 *   POST /push/<device>   a push, answered 201
 *   POST /gone/<device>   a device that no longer exists, answered 410
 *   GET  /received/<device>  what arrived for it
 */

const ORIGIN = "http://127.0.0.1:3902";
const APP_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";

type Received = { body: string; ttl: string | null; urgency: string | null };
const received = new Map<string, Received[]>();

const decode = (part: string) =>
  JSON.parse(new TextDecoder().decode(fromBase64Url(part))) as Record<string, unknown>;

/** RFC 8292 §2 and §3: who signs, for whom, until when, and that the signature holds. */
async function checkVapid(header: string | undefined): Promise<string | null> {
  const match = /^vapid t=([\w-]+)\.([\w-]+)\.([\w-]+), k=([\w-]+)$/.exec(header ?? "");
  if (!match) return "no vapid authorization";
  const [, head = "", claims = "", signature = "", key = ""] = match;
  if (key !== APP_KEY) return "not the app's key";
  if (decode(head).alg !== "ES256") return "not ES256";
  const { aud, exp, sub } = decode(claims);
  const now = Date.now() / 1000;
  if (aud !== ORIGIN) return `audience ${String(aud)}`;
  if (typeof exp !== "number" || exp <= now || exp > now + 24 * 60 * 60) return "bad expiry";
  if (typeof sub !== "string" || !/^(mailto:|https:)/.test(sub)) return "bad subject";
  const publicKey = await crypto.subtle.importKey(
    "raw",
    fromBase64Url(key),
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["verify"],
  );
  const signed = await crypto.subtle.verify(
    { name: "ECDSA", hash: "SHA-256" },
    publicKey,
    fromBase64Url(signature),
    new TextEncoder().encode(`${head}.${claims}`),
  );
  return signed ? null : "bad signature";
}

async function readBody(request: IncomingMessage): Promise<Uint8Array> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(chunk as Buffer);
  return new Uint8Array(Buffer.concat(chunks));
}

createServer((request, response) => {
  const reply = (status: number, body: object = {}) => {
    response.writeHead(status, { "Content-Type": "application/json" });
    response.end(JSON.stringify(body));
  };
  const [, path = "", device = ""] = (request.url ?? "").split("/");

  if (request.method === "GET") {
    // Playwright asks whether it is ready; the tests ask what arrived.
    return reply(200, path === "received" ? (received.get(device) ?? []) : {});
  }
  void (async () => {
    const refused = await checkVapid(request.headers.authorization);
    if (refused) return reply(401, { error: refused });
    if (request.headers["content-encoding"] !== "aes128gcm") return reply(415, {});
    const ttl = request.headers.ttl;
    if (typeof ttl !== "string" || !/^\d+$/.test(ttl)) return reply(400, { error: "no TTL" });
    const body = await readBody(request);
    if (path === "gone") return reply(410);
    received.set(device, [
      ...(received.get(device) ?? []),
      { body: toBase64Url(body), ttl, urgency: request.headers.urgency?.toString() ?? null },
    ]);
    reply(201);
  })().catch(() => reply(500));
}).listen(3902, "127.0.0.1");
