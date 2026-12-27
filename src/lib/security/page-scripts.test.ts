import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { hasStrictScripts, inlineScriptHashes, withStrictScripts } from "./page-scripts";

const hash = (source: string) =>
  `'sha256-${createHash("sha256").update(source, "utf8").digest("base64")}'`;

const page = (head: string, body = "") =>
  `<!DOCTYPE html><html lang="es-MX"><head><meta charSet="utf-8"/>${head}</head><body>${body}</body></html>`;

describe("inlineScriptHashes", () => {
  it("matches the example of the standard", () => {
    // https://www.w3.org/TR/CSP3/#external-hash uses this same way to write a hash.
    expect(inlineScriptHashes("<script>alert('Hello, world.');</script>")).toEqual([
      "'sha256-qznLcsROx4GACP2dm0UCKCzCG+HiZ1guq6ZZDob/Tng='",
    ]);
  });

  it("takes the scripts exactly as they are, spaces, accents and new lines included", () => {
    const source = ' self.__next_f.push([1,"ñ 🌮\\u003c"])\n';
    expect(inlineScriptHashes(page(`<script>${source}</script>`))).toEqual([hash(source)]);
  });

  it("leaves out files and data", () => {
    const html = page(
      '<script src="/_next/static/a.js" async=""></script><script type="application/ld+json">{}</script>',
      '<script type="text/plain">nothing</script>',
    );
    expect(inlineScriptHashes(html)).toEqual([]);
  });

  it("does not take data-src for a file, nor repeats a script", () => {
    const html = page(
      '<script data-src="x">a()</script><script type="text/javascript">b()</script>',
      "<script id='c'>a()</script><script type=module>c()</script>",
    );
    expect(inlineScriptHashes(html)).toEqual([hash("a()"), hash("b()"), hash("c()")]);
  });
});

describe("withStrictScripts", () => {
  it("writes the list right after the charset, before any script", () => {
    expect(withStrictScripts(page("<title>Hola</title><script>a()</script>"))).toBe(
      page(
        `<meta http-equiv="Content-Security-Policy" content="script-src 'self' https://challenges.cloudflare.com ${hash("a()")}"/>` +
          "<title>Hola</title><script>a()</script>",
      ),
    );
  });

  it("puts one more script before anything that the page asks for", () => {
    const html = page('<link rel="stylesheet" href="/a.css"/><script>a()</script>');
    const strict = withStrictScripts(html, "first()");
    expect(strict).toMatch(
      /<meta charSet="utf-8"\/><meta http-equiv[^>]*><script>first\(\)<\/script><link /,
    );
    expect(strict).toContain(`${hash("first()")} ${hash("a()")}`);
    expect(hasStrictScripts(strict)).toBe(true);
  });

  it("goes first in the head when the page says no charset", () => {
    expect(withStrictScripts("<html><head><title>x</title></head></html>")).toMatch(
      /^<html><head><meta http-equiv=/,
    );
  });

  it("knows a page with its list from one without it or with an old one", () => {
    const html = page("<script>a()</script>");
    const strict = withStrictScripts(html);
    expect(hasStrictScripts(html)).toBe(false);
    expect(hasStrictScripts(strict)).toBe(true);
    expect(hasStrictScripts(strict.replace("a()", "b()"))).toBe(false);
  });

  it("refuses what it cannot protect", () => {
    expect(() => withStrictScripts("<p>Sin head</p>")).toThrow("no <head>");
    const once = withStrictScripts(page(""));
    expect(() => withStrictScripts(once)).toThrow("already");
    expect(() =>
      withStrictScripts('<html><head><script>a()</script><meta charset="utf-8"></head></html>'),
    ).toThrow("before the list");
  });
});
