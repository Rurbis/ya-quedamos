import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { latePageScript } from "./late-page";

const tokens = readFileSync(new URL("../../styles/tokens.css", import.meta.url), "utf8");
const color = (name: string) => new RegExp(`--yq-${name}: (#[0-9a-f]{6});`).exec(tokens)?.[1] ?? "";

// What it does in a page is in e2e/errors.spec.ts.
describe("latePageScript", () => {
  it("paints with the colors of tokens.css, in both themes", () => {
    const script = latePageScript(tokens);
    for (const name of ["canvas", "surface-raised", "ink", "brand", "on-brand"]) {
      expect(script).toContain(`--late-${name}:${color(name)}`);
    }
    expect(script.match(/--late-canvas:#/g)).toHaveLength(3);
  });

  it("fits in the HTML of a page: it cannot close its own tag", () => {
    expect(latePageScript(tokens)).not.toMatch(/<\/|<!--/);
  });

  it("does not build a page with colors that are not there", () => {
    expect(() => latePageScript(":root {\n}\n")).toThrow("does not have the colors");
  });
});
