import { strToU8, zipSync } from "fflate";
import { currencyFractionDigits, currencySymbol, exactDecimal } from "@/lib/money/format-money";

/*
 * A small writer of Excel workbooks (Office Open XML, ECMA-376 part 1): the parts Excel needs and nothing
 * else. Text goes in as text, inside the cell, so a concept that starts with "=" is never a formula.
 * Amounts go in as numbers with the format of the currency, and days as days, so they can be added up,
 * filtered and put in pivot tables. https://ecma-international.org/publications-and-standards/standards/ecma-376/
 */

export type Cell =
  | { kind: "text"; value: string; look?: "bold" | "title" | "wrap" }
  | { kind: "money"; minor: number; bold?: boolean }
  | { kind: "day"; value: string }
  | { kind: "count"; value: number }
  | null;

export const text = (value: string): Cell => ({ kind: "text", value });
export const bold = (value: string): Cell => ({ kind: "text", value, look: "bold" });
export const title = (value: string): Cell => ({ kind: "text", value, look: "title" });
export const wrapped = (value: string): Cell => ({ kind: "text", value, look: "wrap" });
export const money = (minor: number): Cell => ({ kind: "money", minor });
export const day = (value: string): Cell => ({ kind: "day", value });
export const count = (value: number): Cell => ({ kind: "count", value });

export type Sheet = {
  /** At most 31 characters, none of []:*?/\ */
  name: string;
  /** In characters, one per column. */
  widths: readonly number[];
  rows: readonly (readonly Cell[])[];
  /** The first row names the columns: it stays on top while scrolling and filters the rest. */
  table?: boolean;
};

const MAIN = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const RELATIONSHIPS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const PACKAGE = "http://schemas.openxmlformats.org/package/2006/relationships";
const DECLARATION = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';

/** The look of each kind of cell: its place in cellXfs of styles.xml. */
const STYLE = { text: 0, bold: 1, title: 2, money: 3, boldMoney: 4, day: 5, wrap: 6 } as const;

/** XML 1.0 takes tabs, line breaks and the rest of Unicode, but no other control character. */
function isAllowed(code: number): boolean {
  if (code === 0x9 || code === 0xa || code === 0xd) return true;
  if (code < 0x20) return false;
  if (code >= 0xd800 && code <= 0xdfff) return false;
  return code !== 0xfffe && code !== 0xffff;
}

export function escapeXml(value: string): string {
  let clean = "";
  for (const char of value) {
    if (!isAllowed(char.codePointAt(0) ?? 0)) continue;
    if (char === "&") clean += "&amp;";
    else if (char === "<") clean += "&lt;";
    else if (char === ">") clean += "&gt;";
    else if (char === '"') clean += "&quot;";
    else clean += char;
  }
  return clean;
}

/** A, B … Z, AA, AB … */
export function columnName(index: number): string {
  let name = "";
  for (let rest = index + 1; rest > 0; rest = Math.floor((rest - 1) / 26)) {
    name = String.fromCharCode(65 + ((rest - 1) % 26)) + name;
  }
  return name;
}

/** Days since 30 December 1899, as Excel counts them: 2026-12-21 is 46377. */
export function daySerial(value: string): number {
  const [year = 0, month = 1, date = 1] = value.split("-").map(Number);
  return Date.UTC(year, month - 1, date) / 86_400_000 + 25_569;
}

function cellXml(cell: Cell, reference: string, currency: string): string {
  if (cell === null) return "";
  switch (cell.kind) {
    case "text": {
      const style = cell.look ? STYLE[cell.look] : STYLE.text;
      return `<c r="${reference}"${style ? ` s="${style}"` : ""} t="inlineStr"><is><t xml:space="preserve">${escapeXml(cell.value)}</t></is></c>`;
    }
    case "money":
      return `<c r="${reference}" s="${cell.bold ? STYLE.boldMoney : STYLE.money}"><v>${exactDecimal(cell.minor, currency)}</v></c>`;
    case "day":
      return `<c r="${reference}" s="${STYLE.day}"><v>${daySerial(cell.value)}</v></c>`;
    case "count":
      return `<c r="${reference}"><v>${cell.value}</v></c>`;
  }
}

const widthOf = (sheet: Sheet) =>
  Math.max(sheet.widths.length, ...sheet.rows.map((row) => row.length), 1);

const lastColumn = (sheet: Sheet) => columnName(widthOf(sheet) - 1);
const lastRow = (sheet: Sheet) => Math.max(sheet.rows.length, 1);
const lastCell = (sheet: Sheet) => `${lastColumn(sheet)}${lastRow(sheet)}`;

function sheetXml(sheet: Sheet, index: number, currency: string): string {
  const selected = index === 0 ? ' tabSelected="1"' : "";
  const view = sheet.table
    ? `<sheetView workbookViewId="0"${selected}><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A2" sqref="A2"/></sheetView>`
    : `<sheetView workbookViewId="0"${selected}/>`;
  const columns = sheet.widths
    .map(
      (width, column) =>
        `<col min="${column + 1}" max="${column + 1}" width="${width}" customWidth="1"/>`,
    )
    .join("");
  const rows = sheet.rows
    .map((row, line) => {
      const cells = row.map((cell, column) =>
        cellXml(cell, `${columnName(column)}${line + 1}`, currency),
      );
      return `<row r="${line + 1}">${cells.join("")}</row>`;
    })
    .join("");
  return (
    `${DECLARATION}<worksheet xmlns="${MAIN}" xmlns:r="${RELATIONSHIPS}">` +
    `<dimension ref="A1:${lastCell(sheet)}"/>` +
    `<sheetViews>${view}</sheetViews>` +
    `<sheetFormatPr defaultRowHeight="15"/>` +
    (columns ? `<cols>${columns}</cols>` : "") +
    `<sheetData>${rows}</sheetData>` +
    (sheet.table ? `<autoFilter ref="A1:${lastCell(sheet)}"/>` : "") +
    `<pageMargins left="0.7" right="0.7" top="0.75" bottom="0.75" header="0.3" footer="0.3"/>` +
    `</worksheet>`
  );
}

/** "$"#,##0.00 for pesos, "USD "#,##0.00 for dollars, without decimals for yenes. */
export function moneyFormat(currency: string): string {
  const digits = currencyFractionDigits(currency);
  const symbol = currencySymbol(currency).replace(/["\s]/g, "");
  const prefix = symbol === "$" ? '"$"' : `"${symbol} "`;
  return `${prefix}#,##0${digits > 0 ? `.${"0".repeat(digits)}` : ""}`;
}

/** Normal, bold, and bold and larger for the title. */
const FONTS =
  `<fonts count="3">` +
  `<font><sz val="11"/><name val="Calibri"/><family val="2"/></font>` +
  `<font><b/><sz val="11"/><name val="Calibri"/><family val="2"/></font>` +
  `<font><b/><sz val="14"/><name val="Calibri"/><family val="2"/></font>` +
  `</fonts>`;

function stylesXml(currency: string): string {
  const xf = (numFmtId: number, fontId: number, extra = "") =>
    `<xf numFmtId="${numFmtId}" fontId="${fontId}" fillId="0" borderId="0" xfId="0"${numFmtId ? ' applyNumberFormat="1"' : ""}${fontId ? ' applyFont="1"' : ""}${extra}`;
  return (
    `${DECLARATION}<styleSheet xmlns="${MAIN}">` +
    `<numFmts count="2"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/>` +
    `<numFmt numFmtId="165" formatCode="${escapeXml(moneyFormat(currency))}"/></numFmts>` +
    FONTS +
    `<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>` +
    `<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>` +
    `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>` +
    `<cellXfs count="7">` +
    `${xf(0, 0)}/>${xf(0, 1)}/>${xf(0, 2)}/>${xf(165, 0)}/>${xf(165, 1)}/>${xf(164, 0)}/>` +
    `${xf(0, 0, ' applyAlignment="1"')}><alignment vertical="top" wrapText="1"/></xf>` +
    `</cellXfs>` +
    `<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>` +
    `</styleSheet>`
  );
}

/** The workbook, ready to save as .xlsx. */
export function writeWorkbook(sheets: readonly Sheet[], currency: string): Uint8Array {
  const parts: Record<string, string> = {
    "[Content_Types].xml":
      `${DECLARATION}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
      `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
      `<Default Extension="xml" ContentType="application/xml"/>` +
      `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>` +
      `<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>` +
      sheets
        .map(
          (_, index) =>
            `<Override PartName="/xl/worksheets/sheet${index + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`,
        )
        .join("") +
      `</Types>`,
    "_rels/.rels":
      `${DECLARATION}<Relationships xmlns="${PACKAGE}">` +
      `<Relationship Id="rId1" Type="${RELATIONSHIPS}/officeDocument" Target="xl/workbook.xml"/>` +
      `</Relationships>`,
    "xl/workbook.xml":
      `${DECLARATION}<workbook xmlns="${MAIN}" xmlns:r="${RELATIONSHIPS}">` +
      `<bookViews><workbookView activeTab="0"/></bookViews>` +
      `<sheets>${sheets
        .map(
          ({ name }, index) =>
            `<sheet name="${escapeXml(name)}" sheetId="${index + 1}" r:id="rId${index + 1}"/>`,
        )
        .join("")}</sheets>` +
      (sheets.some(({ table }) => table)
        ? `<definedNames>${sheets
            .map((sheet, index) =>
              sheet.table
                ? `<definedName name="_xlnm._FilterDatabase" localSheetId="${index}" hidden="1">'${escapeXml(sheet.name)}'!$A$1:$${lastColumn(sheet)}$${lastRow(sheet)}</definedName>`
                : "",
            )
            .join("")}</definedNames>`
        : "") +
      `</workbook>`,
    "xl/_rels/workbook.xml.rels":
      `${DECLARATION}<Relationships xmlns="${PACKAGE}">` +
      sheets
        .map(
          (_, index) =>
            `<Relationship Id="rId${index + 1}" Type="${RELATIONSHIPS}/worksheet" Target="worksheets/sheet${index + 1}.xml"/>`,
        )
        .join("") +
      `<Relationship Id="rId${sheets.length + 1}" Type="${RELATIONSHIPS}/styles" Target="styles.xml"/>` +
      `</Relationships>`,
    "xl/styles.xml": stylesXml(currency),
  };
  sheets.forEach((sheet, index) => {
    parts[`xl/worksheets/sheet${index + 1}.xml`] = sheetXml(sheet, index, currency);
  });
  return zipSync(
    Object.fromEntries(Object.entries(parts).map(([path, xml]) => [path, strToU8(xml)])),
    { level: 6 },
  );
}
