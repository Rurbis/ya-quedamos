import { createHash } from "node:crypto";

/*
 * Which scripts a page may run (ADR-0004). The pages are built ahead of time, so nobody can stamp a
 * fresh nonce on each visit: instead each page lists the hashes of the inline scripts it was built
 * with. scripts/strict-scripts.ts writes that list into the page after `next build`.
 * https://www.w3.org/TR/CSP3/#external-hash
 */

/** Turnstile is the only script from somewhere else. */
export const TURNSTILE_ORIGIN = "https://challenges.cloudflare.com";

const SCRIPT = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
const HEAD = /<head\b[^>]*>/i;
/** Browsers look for the charset in the first 1024 bytes, so the list goes after it. */
const CHARSET = /<meta charset=[^>]*>/i;

const attribute = (attributes: string, name: string) =>
  new RegExp(`(?:^|\\s)${name}(?:=(?:"([^"]*)"|'([^']*)'|(\\S+)))?(?=\\s|/|$)`, "i").exec(
    attributes,
  );

/** Data that travels in a <script>, such as JSON-LD, is not a script: browsers never run it. */
function runs(attributes: string): boolean {
  const type = attribute(attributes, "type");
  const value = (type?.[1] ?? type?.[2] ?? type?.[3] ?? "").trim().toLowerCase();
  return value === "" || value === "module" || value === "text/javascript";
}

/** The hashes of the inline scripts of a page, in order and without repeating. */
export function inlineScriptHashes(html: string): string[] {
  const hashes = [...html.matchAll(SCRIPT)]
    .filter(([, attributes = ""]) => runs(attributes) && !attribute(attributes, "src"))
    .map(([, , source = ""]) => createHash("sha256").update(source, "utf8").digest("base64"));
  return [...new Set(hashes)].map((hash) => `'sha256-${hash}'`);
}

const metaFor = (html: string) => {
  const policy = ["script-src 'self'", TURNSTILE_ORIGIN, ...inlineScriptHashes(html)].join(" ");
  return `<meta http-equiv="Content-Security-Policy" content="${policy}"/>`;
};

/**
 * The page with its list of scripts, which goes before any script of the page. `first` is one more, that
 * has to run before the page asks for any file.
 */
export function withStrictScripts(html: string, first = ""): string {
  if (html.includes('http-equiv="Content-Security-Policy"')) {
    throw new Error("the page already has its list of scripts");
  }
  const place = CHARSET.exec(html) ?? HEAD.exec(html);
  if (!place) throw new Error("the page has no <head>");
  const end = place.index + place[0].length;
  if (inlineScriptHashes(html.slice(0, end)).length > 0) {
    throw new Error("a script runs before the list");
  }
  const rest = `${first && `<script>${first}</script>`}${html.slice(end)}`;
  return `${html.slice(0, end)}${metaFor(rest)}${rest}`;
}

/** Whether a page has the list of exactly the scripts it carries. */
export const hasStrictScripts = (html: string): boolean => html.includes(metaFor(html));
