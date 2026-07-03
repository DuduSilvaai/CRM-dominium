/**
 * Paginates through a Supabase query in chunks of `pageSize` to bypass
 * the default 1000-row limit. Pass any query builder before calling
 * the terminal `.then()` — this helper attaches `.range()` and iterates.
 *
 * Usage:
 *   const rows = await fetchAllRows(() =>
 *     supabase.from("leads").select("*").eq("tenant_id", tenantId)
 *   );
 */
export async function fetchAllRows<T = any>(
  buildQuery: () => any,
  pageSize = 1000
): Promise<T[]> {
  const all: T[] = [];
  let from = 0;

  while (true) {
    const to = from + pageSize - 1;
    const { data, error } = await buildQuery().range(from, to);
    if (error) throw error;
    const chunk = (data || []) as T[];
    all.push(...chunk);
    if (chunk.length < pageSize) break;
    from += pageSize;
  }

  return all;
}
