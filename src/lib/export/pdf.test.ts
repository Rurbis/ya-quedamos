import { readFileSync } from "node:fs";
import { unzlibSync } from "fflate";
import { describe, expect, it } from "vitest";
import type { Expense } from "@/lib/expenses/expenses";
import type { Member } from "@/lib/plans/plans";
import type { Settlement } from "@/lib/settlements/settlements";
import { reportPdf, toLatin1, type PdfPalette } from "./pdf";
import { buildReport } from "./report";

/** The colors the screen reads from the page, read here from tokens.css itself. */
function paletteFromTokens(): PdfPalette {
  const css = readFileSync(new URL("../../styles/tokens.css", import.meta.url), "utf8");
  const token = (name: string) => {
    const value = new RegExp(`--yq-${name}:\\s*([^;]+);`).exec(css)?.[1];
    if (!value) throw new Error(`tokens.css has no --yq-${name}`);
    return value.trim();
  };
  return {
    deep: token("deep"),
    ink: token("ticket-ink"),
    onBrand: token("on-brand"),
    cream: token("cream"),
    lilac: token("lilac"),
  };
}

/** One character per byte: what the standard fonts read. TextDecoder's "latin1" is Windows-1252. */
const bytesToText = (bytes: Uint8Array) => Buffer.from(bytes).toString("latin1");

/** The raw file and the text drawn on each page, in order. */
function read(bytes: Uint8Array) {
  const raw = bytesToText(bytes);
  const streams = [...raw.matchAll(/<<([^<>]*)>>\s*stream(\r?\n)/g)].map((found) => {
    const dictionary = found[1] ?? "";
    const length = Number(/\/Length (\d+)/.exec(dictionary)?.[1] ?? 0);
    const from = (found.index ?? 0) + found[0].length;
    const body = bytes.slice(from, from + length);
    return bytesToText(dictionary.includes("/FlateDecode") ? unzlibSync(body) : body);
  });
  const pages = streams
    .filter((stream) => stream.includes(" Tj"))
    .map((stream) =>
      [...stream.matchAll(/\(((?:\\.|[^\\)])*)\)\s*Tj/g)].map(([, text]) =>
        (text ?? "").replace(/\\([()\\])/g, "$1"),
      ),
    );
  return { raw, streams, pages, text: pages.flat().join("\n") };
}

const member = (id: string, name: string, balanceMinor: number, changes: Partial<Member> = {}) =>
  ({
    id,
    userId: `u-${id}`,
    name,
    photoPath: null,
    role: "member",
    status: "active",
    position: 0,
    balanceMinor,
    ...changes,
  }) satisfies Member;

function expense(index: number, changes: Partial<Expense> = {}): Expense {
  const day = `2026-12-${String((index % 28) + 1).padStart(2, "0")}`;
  return {
    id: `e${index}`,
    description: `Gasto número ${index}`,
    amountMinor: 30_000,
    spentOn: day,
    category: "food",
    notes: null,
    method: "equal",
    receiptPath: null,
    authorId: "ana",
    version: 1,
    createdAt: `${day}T12:00:00Z`,
    deletedAt: null,
    deletedById: null,
    recurringId: null,
    payers: [{ memberId: "ana", amountMinor: 30_000 }],
    split: [
      { memberId: "ana", amountMinor: 15_000, weight: 1 },
      { memberId: "luis", amountMinor: 15_000, weight: 1 },
    ],
    items: [],
    extras: {},
    ...changes,
  };
}

const settlement: Settlement = {
  id: "s",
  fromId: "luis",
  toId: "ana",
  amountMinor: 10_000,
  status: "pending",
  authorId: "luis",
  deciderId: null,
  createdAt: "2026-12-20T12:00:00Z",
};

const palette = paletteFromTokens();

describe("toLatin1", () => {
  it("keeps Spanish as it is", () => {
    expect(toLatin1("¿Año? ¡Sí! Ñandú, pingüino, Ü, café")).toBe(
      "¿Año? ¡Sí! Ñandú, pingüino, Ü, café",
    );
  });

  it("straightens quotes and dashes, and spells the euro", () => {
    expect(toLatin1("“Hola” ‘ya’ — fin – 2…5 € •")).toBe("\"Hola\" 'ya' - fin - 2...5 EUR -");
  });

  it("drops emoji, joiners and marks it cannot draw", () => {
    expect(toLatin1("🌮 Tacos 👨‍👩‍👧 🇲🇽 ❤️ al pastor")).toBe("Tacos al pastor");
    expect(toLatin1("a\u0000b\u200bc")).toBe("abc");
  });

  it("brings letters to the closest ones it has, and marks the rest", () => {
    expect(toLatin1("Łódź Œuvre Ελλάδα 東京 Ağaç")).toBe("Lódz OEuvre ?????? ?? Agaç");
  });

  it("keeps line breaks and no-break spaces", () => {
    expect(toLatin1("uno\r\ndos\tes\u202ftres")).toBe("uno\ndos es\u00a0tres");
  });
});

describe("reportPdf", () => {
  const members = [
    member("ana", "Ana López 🌮", 300_000),
    member("luis", "Luis “el Güero”", -300_000),
    member("sofi", "Sofía", 0, { userId: null }),
  ];
  const expenses = Array.from({ length: 120 }, (_, index) =>
    expense(
      index,
      index === 7 ? { notes: "La propina — 10 %", description: "Tacos (al pastor) \\ 🌮" } : {},
    ),
  );
  const report = buildReport({
    plan: { name: "Viaje a Oaxaca 🌮", emoji: "🌮", currency: "MXN", members },
    expenses,
    settlements: [settlement],
    today: "2026-12-21",
  });
  const { raw, streams, pages, text } = read(reportPdf(report, palette));

  it("is a letter-size PDF of several pages, each with its number", () => {
    expect(raw.startsWith("%PDF-")).toBe(true);
    expect(raw).toContain("/MediaBox [0 0 612. 792.]");
    const count = [...raw.matchAll(/\/Type \/Page\b(?!s)/g)].length;
    expect(count).toBeGreaterThan(2);
    expect(pages).toHaveLength(count);
    pages.forEach((lines, index) => {
      expect(lines).toContain(`Página ${index + 1} de ${count}`);
      expect(lines).toContain("Viaje a Oaxaca · Hecho con Ya Quedamos");
    });
  });

  it("has the summary, every person, who pays whom, every expense and every payment", () => {
    expect(pages[0]?.slice(0, 4)).toEqual([
      "Ya Quedamos",
      "Viaje a Oaxaca",
      "Las cuentas al 21 de diciembre de 2026 · Moneda: MXN",
      "Gastaron $36,000.00 en 120 gastos.",
    ]);
    for (const heading of ["Cómo va cada quien", "Quién le paga a quién", "Gastos", "Pagos"]) {
      expect(text).toContain(heading);
    }
    expect(text).toContain("Le deben $3,000.00");
    expect(text).toContain("Debe $3,000.00");
    expect(text).toContain("Ya quedó");
    expect(text).toContain("Sin cuenta");
    expect(text).toContain("Solo cuentan los pagos confirmados.");
    for (const { description } of expenses.filter((_, index) => index !== 7)) {
      expect(text).toContain(description);
    }
    expect(text).toContain("Falta confirmarlo");
  });

  it("writes the names it can draw and changes the rest", () => {
    expect(text).toContain("Ana López");
    expect(text).toContain('Luis "el Güero"');
    expect(text).toContain("Tacos (al pastor) \\");
    expect(text).toContain("La propina - 10 %");
    expect(text).not.toMatch(/[\u0100-\uffff]/);
  });

  it("never falls back to UTF-16, which the standard fonts draw as nonsense", () => {
    for (const stream of streams) {
      expect(stream).not.toContain("\u00fe\u00ff");
      expect(stream).not.toMatch(/<FEFF/i);
    }
  });

  it("paints with the colors of the brand", () => {
    // jsPDF writes each fill as "r g b rg", with two or three decimals.
    const fills = streams.flatMap((stream) =>
      [...stream.matchAll(/([\d.]+) ([\d.]+) ([\d.]+) rg/g)].map((found) =>
        found.slice(1, 4).map(Number),
      ),
    );
    const painted = (hex: string) => {
      const color = [1, 3, 5].map(
        (start) => Number.parseInt(hex.slice(start, start + 2), 16) / 255,
      );
      return fills.some((fill) =>
        fill.every((part, index) => Math.abs(part - (color[index] ?? 0)) < 0.006),
      );
    };
    expect(painted(palette.deep)).toBe(true);
    expect(painted(palette.cream)).toBe(true);
    expect(painted(palette.ink)).toBe(true);
  });

  it("says so when there is nothing yet", () => {
    const empty = read(
      reportPdf(
        buildReport({
          plan: { name: "🎉", emoji: "🎉", currency: "JPY", members: [member("ana", "Ana", 0)] },
          expenses: [],
          settlements: [],
          today: "2026-12-21",
        }),
        palette,
      ),
    );
    expect(empty.pages).toHaveLength(1);
    expect(empty.text).toContain("Plan");
    expect(empty.text).toContain("Gastaron JPY\u00a00 en 0 gastos.");
    expect(empty.text).toContain("Nadie le debe a nadie: ya quedaron.");
    expect(empty.text).toContain("Todavía no hay gastos.");
    expect(empty.text).toContain("Todavía no hay pagos.");
  });
});
