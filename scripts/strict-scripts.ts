// Gives every prerendered page the list of the scripts it may run (ADR-0004), and before them the one that
// speaks when the files of the page do not arrive (src/lib/errors/late-page.ts).
//
//   after `next build`:  node scripts/strict-scripts.ts
//   before publishing:   node scripts/strict-scripts.ts --check   (what OpenNext takes to Cloudflare)
import { globSync, readFileSync, writeFileSync } from "node:fs";
import { latePageScript } from "../src/lib/errors/late-page.ts";
import {
  hasStrictScripts,
  inlineScriptHashes,
  withStrictScripts,
} from "../src/lib/security/page-scripts.ts";

/** `next start` reads the pages of .next/server; OpenNext, their copies in standalone. */
const BUILT = [".next/server/**/*.html", ".next/standalone/.next/server/**/*.html"];
const PUBLISHED = ".open-next/cache/**/*.cache";

const latePage = latePageScript(readFileSync("src/styles/tokens.css", "utf8"));

function protect() {
  const pages = globSync(BUILT);
  if (pages.length === 0) throw new Error("there are no pages: run `next build` first");
  let most = 0;
  for (const page of pages) {
    const html = readFileSync(page, "utf8");
    try {
      writeFileSync(page, withStrictScripts(html, latePage));
    } catch (cause) {
      throw new Error(`${page} stays without its list of scripts`, { cause });
    }
    most = Math.max(most, inlineScriptHashes(html).length);
  }
  console.log(`Strict scripts: ${pages.length} pages, up to ${most} inline scripts each.`);
}

function check() {
  const pages = globSync(PUBLISHED).flatMap((file) => {
    const { html } = JSON.parse(readFileSync(file, "utf8")) as { html?: string };
    return html === undefined ? [] : [{ file, html }];
  });
  if (pages.length === 0) throw new Error("there is nothing to publish: build with OpenNext first");
  const without = pages
    .filter(({ html }) => !hasStrictScripts(html) || !html.includes(latePage))
    .map(({ file }) => file);
  if (without.length > 0) {
    throw new Error(
      `these pages miss their first scripts, or have old ones:\n${without.join("\n")}`,
    );
  }
  console.log(`Strict scripts: the ${pages.length} pages to publish have their list.`);
}

if (process.argv.includes("--check")) check();
else protect();
