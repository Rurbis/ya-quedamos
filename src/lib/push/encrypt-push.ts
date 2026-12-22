import { concatBytes, fromBase64Url, utf8 } from "./base64url.ts";

/*
 * Message Encryption for Web Push, RFC 8291, with the aes128gcm content coding of RFC 8188: only the
 * device that subscribed can read the message, not the push service that carries it. WebCrypto only, so
 * it runs the same in the Worker, in Node and in the browser.
 * https://www.rfc-editor.org/rfc/rfc8291#section-3.4
 */

const subtle = () => globalThis.crypto.subtle;

/** The keys a device gives when it subscribes (PushSubscription.toJSON().keys), in base64url. */
export type DeviceKeys = { p256dh: string; auth: string };

/** For the RFC's own example: a fixed key and salt instead of fresh random ones. */
export type FixedInputs = { serverKeys: CryptoKeyPair; salt: Uint8Array<ArrayBuffer> };

/** One record holds the whole message (RFC 8291 §4); 4096 is the size the RFC's example uses. */
export const RECORD_SIZE = 4096;

/** What fits in one push: 4096 bytes minus the header, the padding delimiter and the tag. */
export const MAX_PLAINTEXT = RECORD_SIZE - 86 - 1 - 16;

async function hmac(key: Uint8Array<ArrayBuffer>, data: Uint8Array<ArrayBuffer>) {
  const hmacKey = await subtle().importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
  ]);
  return new Uint8Array(await subtle().sign("HMAC", hmacKey, data));
}

/** HKDF with one block of output, as the RFC writes it: HMAC(HMAC(salt, ikm), info || 0x01). */
async function hkdf(salt: Uint8Array<ArrayBuffer>, ikm: Uint8Array<ArrayBuffer>, info: Uint8Array) {
  return hmac(await hmac(salt, ikm), concatBytes(info, Uint8Array.of(1)));
}

/** The keys and nonce of RFC 8291 §3.3–3.4, exposed for the test that compares them with Appendix A. */
export async function deriveKeys({
  ecdhSecret,
  authSecret,
  devicePublic,
  serverPublic,
  salt,
}: {
  ecdhSecret: Uint8Array<ArrayBuffer>;
  authSecret: Uint8Array<ArrayBuffer>;
  devicePublic: Uint8Array;
  serverPublic: Uint8Array;
  salt: Uint8Array<ArrayBuffer>;
}) {
  const keyInfo = concatBytes(utf8("WebPush: info\0"), devicePublic, serverPublic);
  const ikm = await hkdf(authSecret, ecdhSecret, keyInfo);
  const cek = (await hkdf(salt, ikm, utf8("Content-Encoding: aes128gcm\0"))).slice(0, 16);
  const nonce = (await hkdf(salt, ikm, utf8("Content-Encoding: nonce\0"))).slice(0, 12);
  return { ikm, cek, nonce };
}

/**
 * The body of the push: header (salt, record size, the server's one-time public key) and the encrypted
 * message. A new key pair and salt each time, so no two messages share keys.
 */
export async function encryptPush(
  plaintext: Uint8Array,
  device: DeviceKeys,
  fixed?: FixedInputs,
): Promise<Uint8Array<ArrayBuffer>> {
  if (plaintext.length > MAX_PLAINTEXT) throw new Error("push message too long");
  const devicePublic = fromBase64Url(device.p256dh);
  const authSecret = fromBase64Url(device.auth);
  const deviceKey = await subtle().importKey(
    "raw",
    devicePublic,
    { name: "ECDH", namedCurve: "P-256" },
    false,
    [],
  );
  const serverKeys =
    fixed?.serverKeys ??
    ((await subtle().generateKey({ name: "ECDH", namedCurve: "P-256" }, true, [
      "deriveBits",
    ])) as CryptoKeyPair);
  const serverPublic = new Uint8Array(await subtle().exportKey("raw", serverKeys.publicKey));
  const ecdhSecret = new Uint8Array(
    await subtle().deriveBits({ name: "ECDH", public: deviceKey }, serverKeys.privateKey, 256),
  );
  const salt = fixed?.salt ?? globalThis.crypto.getRandomValues(new Uint8Array(16));

  const { cek, nonce } = await deriveKeys({
    ecdhSecret,
    authSecret,
    devicePublic,
    serverPublic,
    salt,
  });
  const aesKey = await subtle().importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  // 0x02 marks the last (and only) record; no extra padding.
  const padded = concatBytes(plaintext, Uint8Array.of(2));
  const ciphertext = new Uint8Array(
    await subtle().encrypt({ name: "AES-GCM", iv: nonce }, aesKey, padded),
  );

  const header = new Uint8Array(16 + 4 + 1 + serverPublic.length);
  header.set(salt, 0);
  new DataView(header.buffer).setUint32(16, RECORD_SIZE);
  header[20] = serverPublic.length;
  header.set(serverPublic, 21);
  return concatBytes(header, ciphertext);
}
