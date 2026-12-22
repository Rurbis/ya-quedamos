// Gives every prerendered page the list of the scripts it may run (ADR-0004).
//
//   after `next build`:  node scripts/strict-scripts.ts
//   before publishing:   node scripts/strict-scripts.ts --check   (what OpenNext takes to Cloudflare)
import { globSync, readFileSync, writeFileSync } from "node:fs";
import {
  hasStrictScripts,
  inlineScriptHashes,
  withStrictScripts,
} from "../src/lib/security/page-scripts.ts";

/** `next start` reads the pages of .next/server; OpenNext, their copies in standalone. */
const BUILT = [".next/server/**/*.html", ".next/standalone/.next/server/**/*.html"];
const PUBLISHED = ".open-next/cache/**/*.cache";

function protect() {
  const pages = globSync(BUILT);
  if (pages.length === 0) throw new Error("there are no pages: run `next build` first");
  let most = 0;
  for (const page of pages) {
    const html = readFileSync(page, "utf8");
    try {
      writeFileSync(page, withStrictScripts(html));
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
  const without = pages.filter(({ html }) => !hasStrictScripts(html)).map(({ file }) => file);
  if (without.length > 0) {
    throw new Error(`these pages have no list of scripts, or an old one:\n${without.join("\n")}`);
  }
  console.log(`Strict scripts: the ${pages.length} pages to publish have their list.`);
}

if (process.argv.includes("--check")) check();
else protect();
