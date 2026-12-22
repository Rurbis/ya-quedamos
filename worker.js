// The Worker that Cloudflare runs: the app that OpenNext builds; before it, the two routes with secret
// keys, so they do not wait for Next.js to wake up (src/lib/worker/secret-routes.ts); and the daily task
// at 12:00 UTC, 06:00 in central Mexico (SPEC-recurring §6), which also sends the pushes left waiting
// (SPEC-notifications §6). Wrangler bundles it, TypeScript included.
// Source: https://opennext.js.org/cloudflare/howtos/custom-worker
import openNext from "./.open-next/worker.js";
import { readDailySettings, runDailyTasks } from "./src/lib/daily/daily-task";
import { answerSecretRoute } from "./src/lib/worker/secret-routes";

const worker = {
  fetch(request, env, ctx) {
    return answerSecretRoute(request, env) ?? openNext.fetch(request, env, ctx);
  },

  // https://developers.cloudflare.com/workers/runtime-apis/handlers/scheduled/
  async scheduled(_controller, env, ctx) {
    ctx.waitUntil(runDailyTasks(readDailySettings(env)));
  },
};

export default worker;
