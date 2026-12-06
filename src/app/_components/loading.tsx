import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div role="status" className="grid gap-4">
      <span className="sr-only">Loading…</span>
      <Skeleton className="h-11 w-[min(100%,18rem)]" />
      <Skeleton className="h-5 w-[min(100%,28rem)]" />
      <div className="grid gap-px overflow-clip rounded-panel border bg-border">
        {[0, 1, 2].map((row) => (
          <div className="flex items-center gap-4 bg-card p-5" key={row}>
            <Skeleton className="size-11 flex-none rounded-[11px]" />
            <div className="grid flex-1 gap-2">
              <Skeleton className="h-5 w-2/5" />
              <Skeleton className="h-4 w-4/5" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
