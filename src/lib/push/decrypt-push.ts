import { deriveKeys } from "./encrypt-push.ts";

/*
 * The other side of RFC 8291: what a browser does with a push it receives. The app never needs it; the
 * tests and the fake push service use it to prove that a device can read what the Worker sends.
 */

const subtle = () => globalThis.crypto.subtle;

export type Device = {
  /** The ECDH key pair the device made when it subscribed. */
  keys: CryptoKeyPair;
  authSecret: Uint8Array<ArrayBuffer>;
};

export async function decryptPush(body: Uint8Array, { keys, authSecret }: Device) {
  const salt = body.slice(0, 16);
  const idLength = body[20] ?? 0;
  const serverPublic = body.slice(21, 21 + idLength);
  const ciphertext = body.slice(21 + idLength);

  const serverKey = await subtle().importKey(
    "raw",
    serverPublic,
    { name: "ECDH", namedCurve: "P-256" },
    false,
    [],
  );
  const ecdhSecret = new Uint8Array(
    await subtle().deriveBits({ name: "ECDH", public: serverKey }, keys.privateKey, 256),
  );
  const devicePublic = new Uint8Array(await subtle().exportKey("raw", keys.publicKey));
  const { cek, nonce } = await deriveKeys({
    ecdhSecret,
    authSecret,
    devicePublic,
    serverPublic,
    salt,
  });
  const aesKey = await subtle().importKey("raw", cek, "AES-GCM", false, ["decrypt"]);
  const padded = new Uint8Array(
    await subtle().decrypt({ name: "AES-GCM", iv: nonce }, aesKey, ciphertext),
  );
  // Padding is zeros after the 0x02 that ends the last record.
  let end = padded.length - 1;
  while (end >= 0 && padded[end] === 0) end -= 1;
  if (padded[end] !== 2) throw new Error("not the last record");
  return padded.slice(0, end);
}
