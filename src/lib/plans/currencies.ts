/** The currencies a Plan can use, the most likely first. Mirrors plans_currency_known of the database. */
export const CURRENCIES = [
  { code: "MXN", name: "Peso mexicano" },
  { code: "USD", name: "Dólar estadounidense" },
  { code: "EUR", name: "Euro" },
  { code: "ARS", name: "Peso argentino" },
  { code: "BOB", name: "Boliviano" },
  { code: "BRL", name: "Real brasileño" },
  { code: "CAD", name: "Dólar canadiense" },
  { code: "CLP", name: "Peso chileno" },
  { code: "COP", name: "Peso colombiano" },
  { code: "CRC", name: "Colón costarricense" },
  { code: "DOP", name: "Peso dominicano" },
  { code: "GBP", name: "Libra esterlina" },
  { code: "GTQ", name: "Quetzal guatemalteco" },
  { code: "HNL", name: "Lempira hondureño" },
  { code: "JPY", name: "Yen japonés" },
  { code: "NIO", name: "Córdoba nicaragüense" },
  { code: "PAB", name: "Balboa panameño" },
  { code: "PEN", name: "Sol peruano" },
  { code: "PYG", name: "Guaraní paraguayo" },
  { code: "UYU", name: "Peso uruguayo" },
  { code: "VES", name: "Bolívar venezolano" },
] as const;

export const DEFAULT_CURRENCY = "MXN";

export function currencyName(code: string): string {
  return CURRENCIES.find((currency) => currency.code === code)?.name ?? code;
}
