import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Pagination as PaginationNav,
  PaginationContent,
  PaginationItem,
} from "@/components/ui/pagination";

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
    <PaginationNav aria-label="Pagination" className="mt-5 justify-start">
      <PaginationContent className="gap-2">
        {page > 1 && (
          <PaginationItem>
            <Button asChild variant="outline">
              <Link href={href(page - 1)} rel="prev">
                <ChevronLeft aria-hidden="true" />
                Previous
              </Link>
            </Button>
          </PaginationItem>
        )}
        <PaginationItem>
          <span
            aria-current="page"
            className="inline-flex min-h-11 items-center px-2 text-sm font-medium"
          >
            Page {page}
          </span>
        </PaginationItem>
        {hasNext && (
          <PaginationItem>
            <Button asChild variant="outline">
              <Link href={href(page + 1)} rel="next">
                Next
                <ChevronRight aria-hidden="true" />
              </Link>
            </Button>
          </PaginationItem>
        )}
      </PaginationContent>
    </PaginationNav>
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
