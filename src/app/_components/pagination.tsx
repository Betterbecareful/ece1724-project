import Link from "next/link";

export function Pagination({
  path,
  page,
  hasNext,
  filters,
}: {
  path: string;
  page: number;
  hasNext: boolean;
  filters: Record<string, string | number | undefined>;
}) {
  if (page === 1 && !hasNext) return null;
  function href(target: number) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(filters))
      if (value && key !== "page") params.set(key, String(value));
    params.set("page", String(target));
    return path + "?" + params;
  }
  return (
    <nav className="pagination" aria-label="Pagination">
      {page > 1 && <Link href={href(page - 1)}>Previous</Link>}
      <span>Page {page}</span>
      {hasNext && <Link href={href(page + 1)}>Next</Link>}
    </nav>
  );
}

export type PageParams = Promise<Record<string, string | string[] | undefined>>;

/**
 * @param params - URL query fields supplied by Next.js.
 * @returns Nonempty fields for the feature schema. Repeated values stay arrays for validation.
 */
export async function readFilters(params: PageParams) {
  return Object.fromEntries(
    Object.entries(await params).filter(([, value]) => value !== ""),
  );
}
