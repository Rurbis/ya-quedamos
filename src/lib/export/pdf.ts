import { jsPDF } from "jspdf";
import { autoTable, type RowInput } from "jspdf-autotable";
import { formatMoney } from "@/lib/money/format-money";
import type { Report } from "./report";

/*
 * The PDF of a Plan (SPEC-insights §3): letter size, with the summary, how each person stands, who pays
 * whom, the expenses and the payments, and the page number. It uses the standard PDF fonts, so nothing
 * is downloaded: they take Latin-1, and the rest of the text is brought to the closest letters it has.
 * https://github.com/parallax/jsPDF · https://github.com/simonbengtsson/jsPDF-AutoTable
 */

/** The colors of the brand that are the same in both themes, read from tokens.css by whoever calls. */
export type PdfPalette = Readonly<{
  /** Titles and the head of the tables. */
  deep: string;
  /** Text. */
  ink: string;
  /** On the head of the tables. */
  onBrand: string;
  /** Every other row. */
  cream: string;
  /** Lines. */
  lilac: string;
}>;

const SWAPS: Readonly<Record<string, string>> = {
  "\u2018": "'",
  "\u2019": "'",
  "\u201a": "'",
  "\u201b": "'",
  "\u2032": "'",
  "\u201c": '"',
  "\u201d": '"',
  "\u201e": '"',
  "\u201f": '"',
  "\u2033": '"',
  "\u2010": "-",
  "\u2011": "-",
  "\u2012": "-",
  "\u2013": "-",
  "\u2014": "-",
  "\u2015": "-",
  "\u2212": "-",
  "\u2026": "...",
  "\u2022": "-",
  "\u20ac": "EUR",
  "\u0141": "L",
  "\u0142": "l",
  "\u0110": "D",
  "\u0111": "d",
  "\u0152": "OE",
  "\u0153": "oe",
  "\u0131": "i",
  "\u2122": "TM",
  "\u2002": " ",
  "\u2003": " ",
  "\u2009": " ",
  "\u202f": "\u00a0",
  "\u2007": "\u00a0",
};

/** What the standard fonts can draw: printable ASCII and Latin-1, and line breaks. */
const drawable = (code: number) =>
  code === 0x0a || (code >= 0x20 && code <= 0x7e) || (code >= 0xa0 && code <= 0xff);

/**
 * The text as the standard PDF fonts can draw it. Accents, ñ, ¿ and ¡ stay; curly quotes and dashes
 * become straight ones; emoji go away; a letter of another alphabet becomes "?". Without this, one
 * character out of Latin-1 makes jsPDF write the whole line in UTF-16, which the standard fonts draw
 * as nonsense.
 */
export function toLatin1(text: string): string {
  let result = "";
  for (const char of text.replace(/\r\n?|\t/g, (found) => (found === "\t" ? " " : "\n"))) {
    const code = char.codePointAt(0) ?? 0;
    if (drawable(code)) {
      result += char;
      continue;
    }
    const swap = SWAPS[char];
    if (swap !== undefined) {
      result += swap;
      continue;
    }
    if (
      /[\p{Extended_Pictographic}\p{Emoji_Modifier}\p{Emoji_Component}\u200d\ufe0e\ufe0f\p{M}\p{Cc}\p{Cf}]/u.test(
        char,
      )
    ) {
      continue;
    }
    const plain = char.normalize("NFD").replace(/\p{M}/gu, "");
    result += plain && [...plain].every((part) => drawable(part.codePointAt(0) ?? 0)) ? plain : "?";
  }
  return result.replace(/[ \u00a0]{2,}/g, " ").trim();
}

const SHORT_DAY = new Intl.DateTimeFormat("es-MX", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
const LONG_DAY = new Intl.DateTimeFormat("es-MX", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

const dateOf = (day: string) => {
  const [year = 0, month = 1, date = 1] = day.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, date));
};

/** How a person stands, in words: "Le deben $250.00", "Debe $300.00" or "Ya quedó". */
function standing(balanceMinor: number, currency: string): string {
  if (balanceMinor > 0) return `Le deben ${formatMoney(balanceMinor, currency)}`;
  if (balanceMinor < 0) return `Debe ${formatMoney(-balanceMinor, currency)}`;
  return "Ya quedó";
}

const PAGE = { margin: 48, top: 56, bottom: 64 } as const;

/** The .pdf file, as bytes. */
export function reportPdf(report: Report, palette: PdfPalette): Uint8Array {
  const doc = new jsPDF({ unit: "pt", format: "letter", compress: true });
  const width = doc.internal.pageSize.getWidth();
  const height = doc.internal.pageSize.getHeight();
  const money = (minor: number) => toLatin1(formatMoney(minor, report.currency));
  const plan = toLatin1(report.planName) || "Plan";
  doc.setProperties({
    title: `Ya Quedamos - ${plan}`,
    subject: `Las cuentas de ${plan}`,
    creator: "Ya Quedamos",
  });
  doc.setLanguage("es-MX");
  doc.setTextColor(palette.ink);
  doc.setDrawColor(palette.lilac);

  let y: number = PAGE.top;

  /** Leaves room for what comes, or starts a new page. */
  const room = (needed: number) => {
    if (y + needed > height - PAGE.bottom) {
      doc.addPage();
      y = PAGE.top;
    }
  };

  const write = (text: string, { size = 10, bold = false, color = palette.ink, gap = 4 } = {}) => {
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setFontSize(size);
    doc.setTextColor(color);
    const lines: string[] = doc.splitTextToSize(toLatin1(text), width - PAGE.margin * 2);
    room(lines.length * size * 1.25);
    doc.text(lines, PAGE.margin, y, { baseline: "top", lineHeightFactor: 1.25 });
    y += lines.length * size * 1.25 + gap;
  };

  const heading = (text: string) => {
    y += 14;
    room(70);
    write(text, { size: 14, bold: true, color: palette.deep, gap: 8 });
  };

  /**
   * A table that continues on the next page with its head. Amounts and their names go to the right;
   * fixed widths keep short things like days on one line.
   */
  const table = (
    head: string[],
    body: RowInput[],
    right: readonly number[],
    widths: Readonly<Record<number, number>> = {},
  ) => {
    autoTable(doc, {
      startY: y,
      head: [head.map(toLatin1)],
      body,
      margin: { left: PAGE.margin, right: PAGE.margin, top: PAGE.top, bottom: PAGE.bottom },
      showHead: "everyPage",
      rowPageBreak: "avoid",
      styles: {
        font: "helvetica",
        fontSize: 9,
        textColor: palette.ink,
        lineColor: palette.lilac,
        lineWidth: { bottom: 0.5 },
        cellPadding: { top: 5, bottom: 5, left: 6, right: 6 },
        overflow: "linebreak",
        valign: "top",
      },
      headStyles: { fillColor: palette.deep, textColor: palette.onBrand, fontStyle: "bold" },
      alternateRowStyles: { fillColor: palette.cream },
      columnStyles: Object.fromEntries(
        head.map((_, column) => [
          column,
          {
            ...(right.includes(column) ? { halign: "right" as const } : {}),
            ...(widths[column] ? { cellWidth: widths[column] } : {}),
          },
        ]),
      ),
      didParseCell: ({ section, column, cell }) => {
        if (section === "head" && right.includes(column.index)) cell.styles.halign = "right";
      },
    });
    y = (doc as jsPDF & { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? y;
  };

  // The summary.
  write("Ya Quedamos", { size: 10, bold: true, color: palette.deep, gap: 6 });
  write(plan, { size: 24, bold: true, color: palette.deep, gap: 6 });
  write(`Las cuentas al ${LONG_DAY.format(dateOf(report.day))} · Moneda: ${report.currency}`, {
    size: 10,
    gap: 14,
  });
  const count = report.expenses.length === 1 ? "1 gasto" : `${report.expenses.length} gastos`;
  write(`Gastaron ${money(report.totalMinor)} en ${count}.`, { size: 13, bold: true, gap: 2 });

  heading("Cómo va cada quien");
  table(
    ["Persona", "Pagó", "Le toca", "Pagos hechos", "Pagos recibidos", "Cómo queda"],
    report.people.map((person) => [
      toLatin1(person.note ? `${person.name}\n${person.note}` : person.name),
      money(person.paidMinor),
      money(person.partMinor),
      money(person.sentMinor),
      money(person.receivedMinor),
      {
        content: toLatin1(standing(person.balanceMinor, report.currency)),
        styles: { fontStyle: "bold" },
      },
    ]),
    [1, 2, 3, 4, 5],
  );
  y += 6;
  write("Solo cuentan los pagos confirmados.", { size: 8 });

  heading("Quién le paga a quién");
  if (report.transfers.length === 0) {
    write("Nadie le debe a nadie: ya quedaron.");
  } else {
    table(
      ["De", "Para", "Monto"],
      report.transfers.map(({ from, to, amountMinor }) => [
        toLatin1(from),
        toLatin1(to),
        money(amountMinor),
      ]),
      [2],
    );
  }

  heading("Gastos");
  if (report.expenses.length === 0) {
    write("Todavía no hay gastos.");
  } else {
    table(
      ["Fecha", "Concepto", "Categoría", "Pagó", "División", "Monto"],
      report.expenses.map((expense) => [
        toLatin1(SHORT_DAY.format(dateOf(expense.day))),
        toLatin1(expense.notes ? `${expense.description}\n${expense.notes}` : expense.description),
        toLatin1(expense.category),
        toLatin1(expense.paidBy),
        toLatin1(expense.method),
        money(expense.amountMinor),
      ]),
      [5],
      { 0: 64, 2: 78, 4: 80, 5: 70 },
    );
  }

  heading("Pagos");
  if (report.payments.length === 0) {
    write("Todavía no hay pagos.");
  } else {
    table(
      ["Fecha", "De", "Para", "Estado", "Monto"],
      report.payments.map((payment) => [
        toLatin1(SHORT_DAY.format(dateOf(payment.day))),
        toLatin1(payment.from),
        toLatin1(payment.to),
        toLatin1(payment.status),
        money(payment.amountMinor),
      ]),
      [4],
      { 0: 64, 3: 96, 4: 70 },
    );
  }

  // The foot of every page, once the number of pages is known.
  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page += 1) {
    doc.setPage(page);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(palette.ink);
    doc.line(PAGE.margin, height - 40, width - PAGE.margin, height - 40);
    doc.text(toLatin1(`${plan} · Hecho con Ya Quedamos`), PAGE.margin, height - 28);
    doc.text(`Página ${page} de ${pages}`, width - PAGE.margin, height - 28, { align: "right" });
  }

  return new Uint8Array(doc.output("arraybuffer"));
}
