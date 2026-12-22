import { newVapidKeys } from "../src/lib/push/vapid.ts";

/*
 * `npm run vapid`: a new pair of VAPID keys for push (SPEC-notifications §6). The public one goes in
 * NEXT_PUBLIC_VAPID_PUBLIC_KEY, where the app is built; the private one only as the Worker secret
 * VAPID_PRIVATE_KEY (npx wrangler secret put VAPID_PRIVATE_KEY). Changing them later means every
 * device has to turn its notices on again.
 */

const { publicKey, privateKey } = await newVapidKeys();

// `npm run --silent vapid -- --env`: only the two lines, for a throwaway pair (the tests in CI).
if (process.argv.includes("--env")) {
  console.log(`NEXT_PUBLIC_VAPID_PUBLIC_KEY=${publicKey}\nVAPID_PRIVATE_KEY=${privateKey}`);
  process.exit(0);
}

console.log(`Llaves nuevas para los avisos push. No compartas la privada ni la subas al repositorio.

Pública (en .env.local y en la configuración del build):
NEXT_PUBLIC_VAPID_PUBLIC_KEY=${publicKey}

Privada (solo como secreto del Worker: npx wrangler secret put VAPID_PRIVATE_KEY):
VAPID_PRIVATE_KEY=${privateKey}`);
