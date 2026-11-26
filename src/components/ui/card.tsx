import * as React from "react";
import { cn } from "@/shared/classnames";

function Card({ className, ...props }: React.ComponentProps<"section">) {
  return (
    <section
      data-slot="card"
      className={cn(
        "min-w-0 rounded-[var(--panel-radius)] border border-[var(--line)] bg-[var(--surface)] p-[clamp(1.1rem,4vw,2rem)] shadow-[var(--shadow)]",
        className,
      )}
      {...props}
    />
  );
}

function CardTitle({ className, ...props }: React.ComponentProps<"h2">) {
  return (
    <h2
      data-slot="card-title"
      className={cn(
        "flex items-center gap-2 [&_svg]:text-[var(--brand)]",
        className,
      )}
      {...props}
    />
  );
}

function CardContent({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-content"
      className={cn("mt-4", className)}
      {...props}
    />
  );
}

export { Card, CardTitle, CardContent };
