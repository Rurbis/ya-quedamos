import type { Report } from "./report";
import {
  bold,
  count,
  day,
  money,
  text,
  title,
  wrapped,
  writeWorkbook,
  type Cell,
  type Sheet,
} from "./xlsx";

/*
 * The Excel file of a Plan (SPEC-insights §3): "Resumen" for reading, and "Gastos", "División" and
 * "Pagos" as plain tables, one row per thing, to filter them and make pivot tables.
 */

const headers = (...names: string[]): Cell[] => names.map(bold);

function summary(report: Report): Sheet {
  const rows: Cell[][] = [
    [title(`${report.emoji} ${report.planName}`.trim())],
    [text("Las cuentas del Plan, hechas con Ya Quedamos.")],
    [],
    [bold("Al día"), day(report.day)],
    [bold("Moneda"), text(report.currency)],
    [bold("Total gastado"), { kind: "money", minor: report.totalMinor, bold: true }],
    [bold("Gastos"), count(report.expenses.length)],
    [],
    headers("Persona", "Pagó", "Le toca", "Pagos que hizo", "Pagos que recibió", "Saldo", "Nota"),
    ...report.people.map((person) => [
      text(person.name),
      money(person.paidMinor),
      money(person.partMinor),
      money(person.sentMinor),
      money(person.receivedMinor),
      { kind: "money", minor: person.balanceMinor, bold: true } satisfies Cell,
      person.note ? text(person.note) : null,
    ]),
    [text("Saldo positivo: le deben. Negativo: debe. Solo cuentan los pagos confirmados.")],
    [],
    [bold("Quién le paga a quién")],
  ];
  if (report.transfers.length === 0) {
    rows.push([text("Nadie le debe a nadie: ya quedaron.")]);
  } else {
    rows.push(headers("De", "Para", "Monto"));
    for (const { from, to, amountMinor } of report.transfers) {
      rows.push([text(from), text(to), money(amountMinor)]);
    }
  }
  return { name: "Resumen", widths: [30, 16, 16, 16, 18, 16, 22], rows };
}

const expenses = (report: Report): Sheet => ({
  name: "Gastos",
  table: true,
  widths: [12, 36, 16, 14, 28, 18, 44],
  rows: [
    headers("Fecha", "Concepto", "Categoría", "Monto", "Pagó", "División", "Notas"),
    ...report.expenses.map((expense) => [
      day(expense.day),
      text(expense.description),
      text(expense.category),
      money(expense.amountMinor),
      text(expense.paidBy),
      text(expense.method),
      expense.notes ? wrapped(expense.notes) : null,
    ]),
  ],
});

const shares = (report: Report): Sheet => ({
  name: "División",
  table: true,
  widths: [12, 36, 28, 14, 14],
  rows: [
    headers("Fecha", "Concepto", "Persona", "Pagó", "Le toca"),
    ...report.expenses.flatMap((expense) =>
      expense.shares.map((share) => [
        day(expense.day),
        text(expense.description),
        text(share.name),
        money(share.paidMinor),
        money(share.partMinor),
      ]),
    ),
  ],
});

const payments = (report: Report): Sheet => ({
  name: "Pagos",
  table: true,
  widths: [12, 28, 28, 14, 20],
  rows: [
    headers("Fecha", "De", "Para", "Monto", "Estado"),
    ...report.payments.map((payment) => [
      day(payment.day),
      text(payment.from),
      text(payment.to),
      money(payment.amountMinor),
      text(payment.status),
    ]),
  ],
});

/** The .xlsx file, as bytes. */
export const reportWorkbook = (report: Report): Uint8Array =>
  writeWorkbook(
    [summary(report), expenses(report), shares(report), payments(report)],
    report.currency,
  );
