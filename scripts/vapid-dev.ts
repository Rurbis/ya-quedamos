import { execSync } from "node:child_process";
import { setTimeout as wait } from "node:timers/promises";
import { newVapidKeys } from "../src/lib/push/vapid.ts";

/*
 * `npm run vapid:dev`: turns on the push notices of the development version in one go
 * (SPEC-notifications §6). It makes the pair of keys, puts each half in its place and publishes again.
 * The private key only goes from here to Cloudflare, through the input of Wrangler: it is never shown,
 * written to a file nor passed as an argument.
 *
 * Needs the GitHub CLI and Wrangler with their sessions open. With the keys already in place it changes
 * nothing, unless it gets `-- --replace`: then every device has to turn its notices on again.
 */

const WORKER = "ya-quedamos-dev";
const PRIVATE_KEY = "VAPID_PRIVATE_KEY";
const PUBLIC_KEY = "NEXT_PUBLIC_VAPID_PUBLIC_KEY";

const say = (text: string) => console.log(`\n${text}`);
const read = (command: string) =>
  execSync(command, { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] });
const names = (command: string) =>
  (JSON.parse(read(command)) as { name: string }[]).map(({ name }) => name);

async function step<T>(what: string, action: () => T | Promise<T>): Promise<T> {
  try {
    return await action();
  } catch {
    say(`No se pudo ${what}. Arriba dice por qué. Puedes volver a correr el mismo comando.`);
    process.exit(1);
  }
}

say("1 de 4 · Reviso qué hay puesto…");
const hasPrivate = await step("leer los secretos de Cloudflare", () =>
  names(`npx wrangler secret list --name ${WORKER} --format json`).includes(PRIVATE_KEY),
);
const hasPublic = await step("leer las variables de GitHub", () =>
  names("gh variable list --env dev --json name").includes(PUBLIC_KEY),
);
if (hasPrivate && hasPublic && !process.argv.includes("--replace")) {
  say("Las dos llaves ya estaban puestas. No cambié nada.");
  process.exit(0);
}

// With only one half in place, both are made again: they work as a pair.
const { publicKey, privateKey } = await newVapidKeys();

say("2 de 4 · Guardo la llave privada en Cloudflare, sin enseñarla…");
await step("guardar la llave privada", () =>
  execSync(`npx wrangler secret put ${PRIVATE_KEY} --name ${WORKER}`, {
    input: privateKey,
    stdio: ["pipe", "inherit", "inherit"],
  }),
);

say("3 de 4 · Guardo la pública en GitHub…");
await step("guardar la llave pública", () =>
  execSync(`gh variable set ${PUBLIC_KEY} --env dev --body ${publicKey}`, { stdio: "inherit" }),
);

say("4 de 4 · Publico la app otra vez. Tarda unos tres minutos…");
const started = new Date(Date.now() - 60_000).toISOString();
await step("empezar a publicar", () =>
  execSync("gh workflow run deploy.yml --ref main -f target=dev", { stdio: "inherit" }),
);
const run = await step("encontrar la publicación", async () => {
  for (let attempt = 0; attempt < 12; attempt += 1) {
    await wait(5000);
    const [latest] = JSON.parse(
      read(
        "gh run list --workflow deploy.yml --event workflow_dispatch --limit 1 --json databaseId,createdAt",
      ),
    ) as { databaseId: number; createdAt: string }[];
    if (latest && latest.createdAt >= started) return latest.databaseId;
  }
  throw new Error("GitHub did not start it");
});
await step("publicar", () =>
  execSync(`gh run watch ${run} --exit-status --interval 15`, {
    stdio: ["ignore", "ignore", "inherit"],
  }),
);
say("Listo. Abre Ajustes → Avisos y activa «Avisos en este dispositivo».");
