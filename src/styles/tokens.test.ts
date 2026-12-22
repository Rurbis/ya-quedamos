import { globSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/*
 * Guards the design tokens:
 *   1. src/styles/tokens.css and the DESIGN.md frontmatter hold the same colors.
 *   2. Both dark blocks in tokens.css (automatic and manual) are identical.
 *   3. No other file writes a color by hand (SPEC-design-system §7, criterion 2).
 *   4. Every text/background pair meets WCAG 2.2 AA in both themes (DESIGN.md → "Contraste medido").
 */

const tokensCss = readFileSync(new URL("./tokens.css", import.meta.url), "utf8");
const designMd = readFileSync(new URL("../../DESIGN.md", import.meta.url), "utf8");

type Tokens = Map<string, string>;

function block(pattern: RegExp, label: string): string {
  const match = pattern.exec(tokensCss);
  if (!match?.[1]) throw new Error(`tokens.css: could not find the ${label} block`);
  return match[1];
}

function declarations(css: string): Tokens {
  const tokens: Tokens = new Map();
  for (const [, name, value] of css.matchAll(/--yq-([a-z0-9-]+):\s*([^;]+);/g)) {
    if (name && value) tokens.set(name, value.trim().toLowerCase());
  }
  return tokens;
}

function colorsOnly(tokens: Tokens): Tokens {
  return new Map([...tokens].filter(([, value]) => /^#[0-9a-f]{6}$/.test(value)));
}

const root = declarations(block(/^:root \{([\s\S]*?)^\}/m, "light (:root)"));
const autoDark = declarations(
  block(/:root:not\(\[data-theme="light"\]\) \{([\s\S]*?)\n {2}\}/, "automatic dark"),
);
const manualDark = declarations(
  block(/^:root\[data-theme="dark"\] \{([\s\S]*?)^\}/m, "manual dark"),
);

const light: Tokens = root;
const dark: Tokens = new Map([...root, ...manualDark]);

function designColors(): { light: Tokens; dark: Tokens } {
  const colorsSection = /^colors:\n((?: {2}.+\n)+)/m.exec(designMd)?.[1];
  if (!colorsSection) throw new Error("DESIGN.md: could not find the colors frontmatter");
  const result = { light: new Map(), dark: new Map() } as { light: Tokens; dark: Tokens };
  for (const [, key, value] of colorsSection.matchAll(
    /^ {2}([a-z0-9-]+): "(#[0-9A-Fa-f]{6})"$/gm,
  )) {
    if (!key || !value) continue;
    if (key.endsWith("-dark")) result.dark.set(key.slice(0, -"-dark".length), value.toLowerCase());
    else result.light.set(key, value.toLowerCase());
  }
  return result;
}

// WCAG 2.2 relative luminance and contrast ratio: https://www.w3.org/TR/WCAG22/#dfn-contrast-ratio
function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((start) => {
    const channel = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [lighter, darker] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (lighter + 0.05) / (darker + 0.05);
}

function color(theme: Tokens, name: string): string {
  const value = theme.get(name);
  if (!value?.startsWith("#")) throw new Error(`missing color token --yq-${name}`);
  return value;
}

const TEXT = ["ink", "ink-muted", "brand-ink", "positive", "negative", "danger", "warning"];
const BACKGROUNDS = ["canvas", "surface", "surface-raised", "panel", "brand-tint"];
const SURFACES = ["canvas", "surface", "surface-raised"];

const textPairs: [string, string][] = [
  ...TEXT.flatMap((fg) => BACKGROUNDS.map((bg): [string, string] => [fg, bg])),
  ["on-brand", "brand"],
  ["on-brand", "brand-hover"],
  // The brand's own world: notices and the celebration look the same in both themes.
  ["on-brand", "deep"],
  ["deep", "cream"],
  ["on-danger", "danger"],
  ["on-member", "member-orange"],
  ["on-member", "member-green"],
  ["on-member", "member-pink"],
  ["on-member", "member-blue"],
  ["on-member", "member-purple"],
  ["on-member-yellow", "member-yellow"],
];

// Non-text contrast (WCAG 1.4.11): control borders, the focus ring and brand-filled controls.
const uiPairs: [string, string][] = ["line-strong", "brand"].flatMap((fg) =>
  SURFACES.map((bg): [string, string] => [fg, bg]),
);

describe("contrast math", () => {
  it("matches the WCAG reference values", () => {
    expect(contrast("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrast("#6f1ed7", "#6f1ed7")).toBe(1);
    expect(contrast("#767676", "#ffffff")).toBeCloseTo(4.54, 2);
  });
});

describe("tokens.css matches DESIGN.md", () => {
  const design = designColors();

  it("has the same light colors", () => {
    expect(Object.fromEntries(colorsOnly(root))).toEqual(Object.fromEntries(design.light));
  });

  it("has the same dark colors", () => {
    expect(Object.fromEntries(colorsOnly(manualDark))).toEqual(Object.fromEntries(design.dark));
  });
});

describe("components", () => {
  it("only use colors from the tokens", () => {
    const src = fileURLToPath(new URL("..", import.meta.url));
    const OUTSIDE_CSS = /^app[\\/](layout\.tsx|manifest\.ts)$/;
    const repeated = [color(light, "canvas"), color(dark, "canvas"), color(light, "brand")];
    const loose = globSync("**/*.{ts,tsx,css}", { cwd: src })
      .filter((file) => !/tokens\.(css|test\.ts)$/.test(file))
      .flatMap((file) =>
        readFileSync(`${src}/${file}`, "utf8")
          .split("\n")
          .filter((line) => /["'[ :(]#[0-9a-f]{3,8}\b|\b(?:rgb|hsl|oklch)a?\(/i.test(line))
          // A <meta> tag and the manifest cannot read CSS variables: they repeat the canvas of each
          // theme and the violet of the entrance.
          .filter((line) => !OUTSIDE_CSS.test(file) || !repeated.some((hex) => line.includes(hex)))
          .map((line) => `${file}: ${line.trim()}`),
      );
    expect(loose).toEqual([]);
  });
});

describe("dark theme blocks", () => {
  it("are identical for the automatic and the manual dark theme", () => {
    expect(Object.fromEntries(autoDark)).toEqual(Object.fromEntries(manualDark));
  });

  it("only override tokens that the light theme defines", () => {
    const unknown = [...manualDark.keys()].filter((name) => !root.has(name));
    expect(unknown).toEqual([]);
  });
});

describe.each([
  ["light", light],
  ["dark", dark],
])("%s theme meets WCAG 2.2 AA", (_name, theme) => {
  it.each(textPairs)("text %s on %s ≥ 4.5:1", (fg, bg) => {
    expect(contrast(color(theme, fg), color(theme, bg))).toBeGreaterThanOrEqual(4.5);
  });

  it.each(uiPairs)("control %s on %s ≥ 3:1", (fg, bg) => {
    expect(contrast(color(theme, fg), color(theme, bg))).toBeGreaterThanOrEqual(3);
  });
});
