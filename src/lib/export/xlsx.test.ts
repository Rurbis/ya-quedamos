import { strFromU8, unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { buildReport } from "./report";
import { reportWorkbook } from "./excel";
import {
  bold,
  columnName,
  count,
  day,
  daySerial,
  escapeXml,
  money,
  moneyFormat,
  text,
  writeWorkbook,
} from "./xlsx";

/** Every part of the file, as text. */
const open = (bytes: Uint8Array): Record<string, string> =>
  Object.fromEntries(
    Object.entries(unzipSync(bytes)).map(([path, data]) => [path, strFromU8(data)]),
  );

/**
 * Whether the XML is well formed: every tag closes in order, attributes are quoted and every "&" starts
 * an entity. Enough for what the writer makes; Excel itself opens the real file (SPEC-insights §7).
 */
function wellFormed(xml: string): boolean {
  const stack: string[] = [];
  for (const [tag] of xml.matchAll(/<[^>]*>/g)) {
    if (tag.startsWith("<?")) continue;
    if (!/^<\/?[\w:]+(\s+[\w:]+="[^"<]*")*\s*\/?>$/.test(tag)) return false;
    const name = /^<\/?([\w:]+)/.exec(tag)?.[1] ?? "";
    if (tag.startsWith("</")) {
      if (stack.pop() !== name) return false;
    } else if (!tag.endsWith("/>")) {
      stack.push(name);
    }
  }
  return stack.length === 0 && !/&(?!(amp|lt|gt|quot|apos);)/.test(xml);
}

/** The cell of a sheet, as written. */
const cellOf = (sheet: string, reference: string) =>
  new RegExp(`<c r="${reference}"[^>]*>(.*?)</c>`).exec(sheet)?.[0] ?? "";

describe("columnName", () => {
  it("counts columns as Excel does", () => {
    expect([0, 1, 25, 26, 27, 701, 702].map(columnName)).toEqual([
      "A",
      "B",
      "Z",
      "AA",
      "AB",
      "ZZ",
      "AAA",
    ]);
  });
});

describe("daySerial", () => {
  it("counts days from 30 December 1899", () => {
    expect(daySerial("1900-03-01")).toBe(61);
    expect(daySerial("2025-01-01")).toBe(45_658);
    expect(daySerial("2026-12-21")).toBe(46_377);
  });
});

describe("escapeXml", () => {
  it("escapes what XML reserves and drops the control characters it does not take", () => {
    expect(escapeXml('Tacos & "más" <3')).toBe("Tacos &amp; &quot;más&quot; &lt;3");
    expect(escapeXml("a\u0000b\u0008c\td\ne\u001ff\ufffeg")).toBe("abc\td\nefg");
    expect(escapeXml("lone \ud800 half")).toBe("lone  half");
    expect(escapeXml("🌮 ñ")).toBe("🌮 ñ");
  });
});

describe("moneyFormat", () => {
  it("shows the symbol and the decimals of the currency", () => {
    expect(moneyFormat("MXN")).toBe('"$"#,##0.00');
    expect(moneyFormat("USD")).toBe('"USD "#,##0.00');
    expect(moneyFormat("JPY")).toMatch(/^"JPY "#,##0$/);
  });
});

describe("writeWorkbook", () => {
  const parts = open(
    writeWorkbook(
      [
        {
          name: "Resumen",
          widths: [20, 12],
          rows: [[bold("Total"), money(123_450)], [], [text("Al día"), day("2026-12-21")]],
        },
        {
          name: "Gastos",
          table: true,
          widths: [12, 30, 12],
          rows: [
            [bold("Fecha"), bold("Concepto"), bold("Monto")],
            [day("2026-12-20"), text("=SUM(A1:A9)"), money(-5)],
            [day("2026-12-21"), text("Tacos & más\u0007"), money(0)],
            [null, text("Personas"), count(4)],
          ],
        },
      ],
      "MXN",
    ),
  );

  it("has every part Excel needs, and all of them are well formed", () => {
    expect(Object.keys(parts).toSorted()).toEqual([
      "[Content_Types].xml",
      "_rels/.rels",
      "xl/_rels/workbook.xml.rels",
      "xl/styles.xml",
      "xl/workbook.xml",
      "xl/worksheets/sheet1.xml",
      "xl/worksheets/sheet2.xml",
    ]);
    for (const [path, xml] of Object.entries(parts)) {
      expect(wellFormed(xml), path).toBe(true);
    }
    expect(parts["[Content_Types].xml"]).toContain('PartName="/xl/worksheets/sheet2.xml"');
    expect(parts["xl/_rels/workbook.xml.rels"]).toContain('Target="worksheets/sheet2.xml"');
  });

  it("names the sheets in order", () => {
    expect(parts["xl/workbook.xml"]).toMatch(
      /<sheet name="Resumen" sheetId="1" r:id="rId1"\/><sheet name="Gastos" sheetId="2" r:id="rId2"\/>/,
    );
  });

  it("writes amounts as exact numbers with the money format", () => {
    const sheet = parts["xl/worksheets/sheet1.xml"] ?? "";
    expect(cellOf(sheet, "B1")).toBe('<c r="B1" s="3"><v>1234.50</v></c>');
    expect(cellOf(parts["xl/worksheets/sheet2.xml"] ?? "", "C2")).toContain("<v>-0.05</v>");
    expect(parts["xl/styles.xml"]).toContain(
      '<numFmt numFmtId="165" formatCode="&quot;$&quot;#,##0.00"/>',
    );
  });

  it("writes days as days", () => {
    expect(cellOf(parts["xl/worksheets/sheet1.xml"] ?? "", "B3")).toBe(
      '<c r="B3" s="5"><v>46377</v></c>',
    );
    expect(parts["xl/styles.xml"]).toContain('formatCode="dd/mm/yyyy"');
  });

  it("keeps text as text, so nothing becomes a formula", () => {
    const sheet = parts["xl/worksheets/sheet2.xml"] ?? "";
    expect(cellOf(sheet, "B2")).toBe(
      '<c r="B2" t="inlineStr"><is><t xml:space="preserve">=SUM(A1:A9)</t></is></c>',
    );
    expect(sheet).not.toContain("<f>");
    expect(cellOf(sheet, "B3")).toContain(">Tacos &amp; más</t>");
  });

  it("leaves out empty cells and keeps counts as plain numbers", () => {
    const sheet = parts["xl/worksheets/sheet2.xml"] ?? "";
    expect(sheet).not.toContain('r="A4"');
    expect(cellOf(sheet, "C4")).toBe('<c r="C4"><v>4</v></c>');
    expect(parts["xl/worksheets/sheet1.xml"]).toContain('<row r="2"></row>');
  });

  it("keeps the names of the columns on top and lets them filter the table", () => {
    const table = parts["xl/worksheets/sheet2.xml"] ?? "";
    expect(table).toContain(
      '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>',
    );
    expect(table).toContain('<autoFilter ref="A1:C4"/>');
    expect(table).toContain('<dimension ref="A1:C4"/>');
    expect(parts["xl/workbook.xml"]).toContain(
      `<definedName name="_xlnm._FilterDatabase" localSheetId="1" hidden="1">'Gastos'!$A$1:$C$4</definedName>`,
    );
    const summary = parts["xl/worksheets/sheet1.xml"] ?? "";
    expect(summary).not.toContain("<pane");
    expect(summary).not.toContain("<autoFilter");
    expect(summary).toContain('tabSelected="1"');
    expect(summary).toContain('<col min="1" max="1" width="20" customWidth="1"/>');
  });

  it("writes a workbook with no tables and an empty sheet", () => {
    const empty = open(writeWorkbook([{ name: "Vacía", widths: [], rows: [] }], "JPY"));
    expect(empty["xl/workbook.xml"]).not.toContain("definedNames");
    expect(empty["xl/worksheets/sheet1.xml"]).toContain('<dimension ref="A1:A1"/>');
    expect(empty["xl/worksheets/sheet1.xml"]).not.toContain("<cols>");
    expect(Object.values(empty).every(wellFormed)).toBe(true);
  });
});

describe("reportWorkbook", () => {
  const report = buildReport({
    plan: {
      name: "Viaje & <amigos>",
      emoji: "🌮",
      currency: "MXN",
      members: [
        {
          id: "ana",
          userId: "u-ana",
          name: "Ana",
          photoPath: null,
          role: "admin",
          status: "active",
          position: 0,
          balanceMinor: 15_000,
        },
        {
          id: "luis",
          userId: null,
          name: "=Luis",
          photoPath: null,
          role: "member",
          status: "active",
          position: 1,
          balanceMinor: -15_000,
        },
      ],
    },
    expenses: [
      {
        id: "a",
        description: "Hotel",
        amountMinor: 30_000,
        spentOn: "2026-12-20",
        category: "lodging",
        notes: "Dos noches",
        method: "equal",
        receiptPath: null,
        authorId: "ana",
        version: 1,
        createdAt: "2026-12-20T12:00:00Z",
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
      },
    ],
    settlements: [],
    today: "2026-12-21",
  });
  const parts = open(reportWorkbook(report));
  const sheet = (index: number) => parts[`xl/worksheets/sheet${index}.xml`] ?? "";
  const texts = (xml: string) =>
    [...xml.matchAll(/<t xml:space="preserve">(.*?)<\/t>/g)].map(([, value]) => value);

  it("has the four sheets, all well formed", () => {
    expect(
      [...(parts["xl/workbook.xml"] ?? "").matchAll(/<sheet name="([^"]+)"/g)].map(
        ([, name]) => name,
      ),
    ).toEqual(["Resumen", "Gastos", "División", "Pagos"]);
    expect(Object.values(parts).every(wellFormed)).toBe(true);
  });

  it("sums up the Plan, each person and who pays whom", () => {
    const summary = texts(sheet(1));
    expect(summary[0]).toBe("🌮 Viaje &amp; &lt;amigos&gt;");
    expect(summary).toEqual(
      expect.arrayContaining(["Total gastado", "Persona", "Saldo", "=Luis", "Sin cuenta", "De"]),
    );
    expect(sheet(1)).toContain("<v>300.00</v>");
    expect(sheet(1)).toContain("<v>-150.00</v>");
  });

  it("says when nobody owes anything", () => {
    const even = open(reportWorkbook({ ...report, transfers: [] }));
    expect(texts(even["xl/worksheets/sheet1.xml"] ?? "")).toContain(
      "Nadie le debe a nadie: ya quedaron.",
    );
  });

  it("lists the expenses, the parts of each one and the payments as tables", () => {
    expect(texts(sheet(2))).toEqual([
      "Fecha",
      "Concepto",
      "Categoría",
      "Monto",
      "Pagó",
      "División",
      "Notas",
      "Hotel",
      "Hospedaje",
      "Ana",
      "Partes iguales",
      "Dos noches",
    ]);
    expect(sheet(3)).toContain('<autoFilter ref="A1:E3"/>');
    expect(texts(sheet(3))).toEqual(expect.arrayContaining(["Persona", "Le toca", "Ana", "=Luis"]));
    expect(sheet(4)).toContain('<autoFilter ref="A1:E1"/>');
  });
});
