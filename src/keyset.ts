// The requested page size is explicit. Continue to an empty page because a
// deployment can impose a smaller response cap than requested.
export async function collectByKey<T>(
  page: (after: string | undefined) => PromiseLike<{ data: T[] | null; error: unknown }>,
  key: (row: T) => string,
  signal?: AbortSignal,
): Promise<T[]> {
  const all: T[] = [];
  let cursor: string | undefined;
  for (;;) {
    signal?.throwIfAborted();
    const { data, error } = await page(cursor);
    if (error) throw error;
    if (!data?.length) return all;
    const next = key(data[data.length - 1]);
    if (!next || (cursor && next <= cursor)) throw new Error('Invalid page cursor');
    all.push(...data);
    cursor = next;
  }
}
