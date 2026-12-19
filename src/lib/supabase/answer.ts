/** What the database answered, or the error it refused with, thrown. */
export async function answer<T>(
  request: PromiseLike<{ data: T; error: null } | { data: null; error: unknown }>,
): Promise<T> {
  const { data, error } = await request;
  if (error) throw error;
  return data as T;
}
