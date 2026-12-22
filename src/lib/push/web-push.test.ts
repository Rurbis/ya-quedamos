import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { concatBytes, fromBase64Url, toBase64Url, utf8 } from "./base64url";
import { decryptPush } from "./decrypt-push";
import { deriveKeys, encryptPush, MAX_PLAINTEXT } from "./encrypt-push";
import {
  audienceOf,
  importSigningKey,
  newVapidKeys,
  vapidAuthorization,
  VAPID_LIFETIME_S,
} from "./vapid";

const subtle = globalThis.crypto.subtle;
const b = fromBase64Url;

// RFC 8291 §5 and Appendix A, copied from https://www.rfc-editor.org/rfc/rfc8291.txt.
const RFC = {
  plaintext: "V2hlbiBJIGdyb3cgdXAsIEkgd2FudCB0byBiZSBhIHdhdGVybWVsb24",
  asPublic:
    "BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8",
  asPrivate: "yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw",
  uaPublic:
    "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4",
  uaPrivate: "q1dXpw3UpT5VOmu_cf_v6ih07Aems3njxI-JWgLcM94",
  salt: "DGv6ra1nlYgDCS1FRnbzlw",
  authSecret: "BTBZMqHH6r4Tts7J_aSIgg",
  ecdhSecret: "kyrL1jIIOHEzg3sM2ZWRHDRB62YACZhhSlknJ672kSs",
  ikm: "S4lYMb_L0FxCeq0WhDx813KgSYqU26kOyzWUdsXYyrg",
  cek: "oIhVW04MRdy2XN9CiKLxTg",
  nonce: "4h_95klXJ5E_qnoN",
  header:
    "DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8",
  ciphertext: "8pfeW0KbunFT06SuDKoJH9Ql87S1QUrdirN6GcG7sFz1y1sqLgVi1VhjVkHsUoEsbI_0LpXMuGvnzQ",
  body: "DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN",
};

/** A P-256 key pair from the RFC's base64url halves. */
async function rfcKeyPair(publicKey: string, privateKey: string, usages: KeyUsage[]) {
  const point = b(publicKey);
  const jwk = {
    kty: "EC",
    crv: "P-256",
    x: toBase64Url(point.slice(1, 33)),
    y: toBase64Url(point.slice(33)),
    d: privateKey,
  };
  const algorithm = { name: "ECDH", namedCurve: "P-256" };
  return {
    privateKey: await subtle.importKey("jwk", jwk, algorithm, true, usages),
    publicKey: await subtle.importKey("raw", point, algorithm, true, []),
  };
}

/** A device as a browser makes it when it subscribes. */
async function newDevice() {
  const keys = (await subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, [
    "deriveBits",
  ])) as CryptoKeyPair;
  const authSecret = globalThis.crypto.getRandomValues(new Uint8Array(16));
  const p256dh = toBase64Url(new Uint8Array(await subtle.exportKey("raw", keys.publicKey)));
  return { keys, authSecret, subscription: { p256dh, auth: toBase64Url(authSecret) } };
}

describe("base64url", () => {
  it("goes there and back for any bytes", () => {
    fc.assert(
      fc.property(fc.uint8Array({ maxLength: 200 }), (bytes) => {
        const text = toBase64Url(bytes);
        expect(text).toMatch(/^[A-Za-z0-9_-]*$/);
        expect(fromBase64Url(text)).toEqual(bytes);
      }),
    );
  });

  it("refuses what is not base64url", () => {
    expect(() => fromBase64Url("abc+/")).toThrow("not base64url");
    expect(() => fromBase64Url("a b")).toThrow("not base64url");
  });

  it("joins bytes in order", () => {
    expect(concatBytes(Uint8Array.of(1), Uint8Array.of(), Uint8Array.of(2, 3))).toEqual(
      Uint8Array.of(1, 2, 3),
    );
  });
});

describe("RFC 8291 encryption", () => {
  it("shares the secret of the RFC's example", async () => {
    const server = await rfcKeyPair(RFC.asPublic, RFC.asPrivate, ["deriveBits"]);
    const device = await subtle.importKey(
      "raw",
      b(RFC.uaPublic),
      { name: "ECDH", namedCurve: "P-256" },
      false,
      [],
    );
    const secret = await subtle.deriveBits(
      { name: "ECDH", public: device },
      server.privateKey,
      256,
    );
    expect(toBase64Url(new Uint8Array(secret))).toBe(RFC.ecdhSecret);
  });

  it("derives the keys of Appendix A", async () => {
    const keys = await deriveKeys({
      ecdhSecret: b(RFC.ecdhSecret),
      authSecret: b(RFC.authSecret),
      devicePublic: b(RFC.uaPublic),
      serverPublic: b(RFC.asPublic),
      salt: b(RFC.salt),
    });
    expect(toBase64Url(keys.ikm)).toBe(RFC.ikm);
    expect(toBase64Url(keys.cek)).toBe(RFC.cek);
    expect(toBase64Url(keys.nonce)).toBe(RFC.nonce);
  });

  it("writes the RFC's message byte for byte", async () => {
    const serverKeys = await rfcKeyPair(RFC.asPublic, RFC.asPrivate, ["deriveBits"]);
    const body = await encryptPush(
      b(RFC.plaintext),
      { p256dh: RFC.uaPublic, auth: RFC.authSecret },
      { serverKeys, salt: b(RFC.salt) },
    );
    expect(body.slice(0, 86)).toEqual(b(RFC.header));
    expect(body.slice(86)).toEqual(b(RFC.ciphertext));
    expect(toBase64Url(body)).toBe(RFC.body);
  });

  it("is read by the RFC's device", async () => {
    const keys = await rfcKeyPair(RFC.uaPublic, RFC.uaPrivate, ["deriveBits"]);
    const message = await decryptPush(b(RFC.body), { keys, authSecret: b(RFC.authSecret) });
    expect(new TextDecoder().decode(message)).toBe("When I grow up, I want to be a watermelon");
  });

  it("is read by the device it was written for, whatever the message", async () => {
    const device = await newDevice();
    await fc.assert(
      fc.asyncProperty(fc.uint8Array({ maxLength: MAX_PLAINTEXT }), async (plaintext) => {
        const body = await encryptPush(plaintext, device.subscription);
        expect(await decryptPush(body, device)).toEqual(plaintext);
      }),
      { numRuns: 25 },
    );
  });

  it("uses a new key and salt for every message", async () => {
    const { subscription } = await newDevice();
    const first = await encryptPush(utf8("Hola"), subscription);
    const second = await encryptPush(utf8("Hola"), subscription);
    expect(first.slice(0, 16)).not.toEqual(second.slice(0, 16));
    expect(first.slice(21, 86)).not.toEqual(second.slice(21, 86));
  });

  it("cannot be read by another device, nor after a change", async () => {
    const device = await newDevice();
    const body = await encryptPush(utf8("Ana agregó «Tacos»"), device.subscription);
    await expect(decryptPush(body, await newDevice())).rejects.toThrow();
    const changed = body.slice();
    changed[100] = (changed[100] ?? 0) ^ 1;
    await expect(decryptPush(changed, device)).rejects.toThrow();
  });

  it("refuses what does not fit in one record", async () => {
    const { subscription } = await newDevice();
    await expect(encryptPush(new Uint8Array(MAX_PLAINTEXT + 1), subscription)).rejects.toThrow(
      "push message too long",
    );
  });
});

describe("RFC 8292 VAPID", () => {
  const NOW = new Date("2026-12-22T12:00:00Z");

  it("makes keys of the right shape", async () => {
    const { publicKey, privateKey } = await newVapidKeys();
    expect(b(publicKey)).toHaveLength(65);
    expect(b(publicKey)[0]).toBe(4);
    expect(b(privateKey)).toHaveLength(32);
  });

  it("signs a JWT that the public key verifies", async () => {
    const keys = { ...(await newVapidKeys()), subject: "https://ya-quedamos.example" };
    const header = await vapidAuthorization(
      keys,
      await importSigningKey(keys),
      "https://fcm.googleapis.com",
      NOW,
    );

    const [, token, publicKey] = /^vapid t=([^,]+), k=(.+)$/.exec(header) ?? [];
    expect(publicKey).toBe(keys.publicKey);
    const [head, claims, signature] = (token ?? "").split(".");
    const read = (part?: string) => JSON.parse(new TextDecoder().decode(b(part ?? ""))) as unknown;
    expect(read(head)).toEqual({ typ: "JWT", alg: "ES256" });
    expect(read(claims)).toEqual({
      aud: "https://fcm.googleapis.com",
      exp: NOW.getTime() / 1000 + VAPID_LIFETIME_S,
      sub: "https://ya-quedamos.example",
    });
    expect(VAPID_LIFETIME_S).toBeLessThanOrEqual(24 * 60 * 60);
    expect(b(signature ?? "")).toHaveLength(64);

    const verifier = await subtle.importKey(
      "raw",
      b(keys.publicKey),
      { name: "ECDSA", namedCurve: "P-256" },
      false,
      ["verify"],
    );
    const valid = await subtle.verify(
      { name: "ECDSA", hash: "SHA-256" },
      verifier,
      b(signature ?? ""),
      utf8(`${head}.${claims}`),
    );
    expect(valid).toBe(true);
  });

  it("refuses keys of another shape", async () => {
    const { publicKey, privateKey } = await newVapidKeys();
    const subject = "https://ya-quedamos.example";
    await expect(
      importSigningKey({ publicKey: publicKey.slice(0, 40), privateKey, subject }),
    ).rejects.toThrow("not a P-256 point");
    await expect(
      importSigningKey({ publicKey, privateKey: privateKey.slice(0, 20), subject }),
    ).rejects.toThrow("not 32 bytes");
  });

  it("is meant for the push service's origin", () => {
    expect(audienceOf("https://fcm.googleapis.com/fcm/send/abc:def")).toBe(
      "https://fcm.googleapis.com",
    );
    expect(audienceOf("https://web.push.apple.com/QGuQ?x=1")).toBe("https://web.push.apple.com");
  });
});
