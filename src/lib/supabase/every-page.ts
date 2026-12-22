/** Supabase answers at most this many rows to one question (max_rows in supabase/config.jsonc). */
export const PAGE_ROWS = 1000;

/**
 * Asks for one page after another until one comes back short, and returns all the rows in order.
 * `askPage` gets the first and the last row of the page, both included, as `.range()` takes them.
 */
export async function everyPage<T>(
  askPage: (from: number, to: number) => Promise<readonly T[]>,
): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE_ROWS) {
    const page = await askPage(from, from + PAGE_ROWS - 1);
    rows.push(...page);
    if (page.length < PAGE_ROWS) return rows;
  }
}
