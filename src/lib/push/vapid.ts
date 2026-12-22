import { concatBytes, fromBase64Url, toBase64Url, utf8 } from "./base64url.ts";

/*
 * Voluntary Application Server Identification, RFC 8292: each push carries a JWT signed with the app's
 * private key, so the push service knows that it comes from whoever the device subscribed with. The
 * public key is the one the browser got when it subscribed (applicationServerKey).
 * https://www.rfc-editor.org/rfc/rfc8292#section-3
 */

const subtle = () => globalThis.crypto.subtle;

/** Under the 24 hours the RFC allows (§2), and the same for every push of one run. */
export const VAPID_LIFETIME_S = 12 * 60 * 60;

export type VapidKeys = {
  /** The P-256 public key, uncompressed (65 bytes), in base64url: NEXT_PUBLIC_VAPID_PUBLIC_KEY. */
  publicKey: string;
  /** Its private number d (32 bytes), in base64url: the Worker secret VAPID_PRIVATE_KEY. */
  privateKey: string;
  /** Who to contact about these pushes: the app's address (RFC 8292 §2.1). */
  subject: string;
};

/** The signing key, from the two halves kept apart: the public key gives x and y. */
export async function importSigningKey({ publicKey, privateKey }: VapidKeys): Promise<CryptoKey> {
  const point = fromBase64Url(publicKey);
  if (point.length !== 65 || point[0] !== 4)
    throw new Error("VAPID public key is not a P-256 point");
  if (fromBase64Url(privateKey).length !== 32) throw new Error("VAPID private key is not 32 bytes");
  return subtle().importKey(
    "jwk",
    {
      kty: "EC",
      crv: "P-256",
      x: toBase64Url(point.slice(1, 33)),
      y: toBase64Url(point.slice(33, 65)),
      d: privateKey,
    },
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign"],
  );
}

/** The origin of the push service, which is the audience of the JWT (§2). */
export const audienceOf = (endpoint: string): string => new URL(endpoint).origin;

/**
 * The Authorization header for one push service: `vapid t=<JWT>, k=<public key>`. ES256 in WebCrypto
 * gives the signature as r || s, 64 bytes, which is what JWS wants (RFC 7518 §3.4).
 */
export async function vapidAuthorization(
  keys: VapidKeys,
  signingKey: CryptoKey,
  audience: string,
  now: Date = new Date(),
): Promise<string> {
  const encode = (value: object) => toBase64Url(utf8(JSON.stringify(value)));
  const unsigned = `${encode({ typ: "JWT", alg: "ES256" })}.${encode({
    aud: audience,
    exp: Math.floor(now.getTime() / 1000) + VAPID_LIFETIME_S,
    sub: keys.subject,
  })}`;
  const signature = new Uint8Array(
    await subtle().sign({ name: "ECDSA", hash: "SHA-256" }, signingKey, utf8(unsigned)),
  );
  return `vapid t=${unsigned}.${toBase64Url(signature)}, k=${keys.publicKey}`;
}

/** A new pair of VAPID keys, in the form the app keeps them. For `npm run vapid`. */
export async function newVapidKeys(): Promise<Pick<VapidKeys, "publicKey" | "privateKey">> {
  const pair = (await subtle().generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, [
    "sign",
    "verify",
  ])) as CryptoKeyPair;
  const publicKey = new Uint8Array(await subtle().exportKey("raw", pair.publicKey));
  const { d } = await subtle().exportKey("jwk", pair.privateKey);
  if (!d) throw new Error("the private key has no d");
  return { publicKey: toBase64Url(concatBytes(publicKey)), privateKey: d };
}
