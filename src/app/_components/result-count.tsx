"use client";

import { useEffect, useRef } from "react";

/**
 * @param props - Applied query, visible count, pagination state, and the result label in both forms.
 * @returns A live result count that highlights newly loaded results after a query change.
 */
export function ResultCount({
  query,
  count,
  page,
  hasNext,
  singular,
  plural,
}: {
  query: string;
  count: number;
  page: number;
  hasNext: boolean;
  singular: string;
  plural: string;
}) {
  const previous = useRef(query);
  const label = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (query === previous.current) return;
    previous.current = query;
    if (
      !count ||
      !window.matchMedia("(prefers-reduced-motion: no-preference)").matches
    )
      return;

    const animation = label.current?.animate?.([{ opacity: 1 }, { opacity: 0 }], {
      duration: 550,
      easing: "ease-out",
    });

    return () => animation?.cancel();
  }, [query, count]);

  return (
    <p
      className="relative isolate text-muted-foreground"
      aria-live="polite"
      aria-atomic="true"
    >
      <span
        className="absolute -inset-x-1.5 -inset-y-[0.18rem] -z-10 rounded-md bg-accent opacity-0 motion-reduce:hidden"
        ref={label}
        aria-hidden="true"
      />
      {count} {count === 1 ? singular : plural}
      {(page > 1 || hasNext) && " on this page"}
    </p>
  );
}
