import type { ComponentProps, ReactNode } from "react";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { cn } from "@/shared/classnames";

/**
 * @param props - Message, optional supporting copy and icon, and optional actions as children.
 * @returns A shadcn/ui Empty block for a list or page with nothing to show.
 */
export function EmptyState({
  title,
  description,
  icon,
  children,
  className,
  ...props
}: Omit<ComponentProps<typeof Empty>, "title"> & {
  title: ReactNode;
  description?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <Empty
      className={cn(
        "gap-4 rounded-panel border border-input bg-card p-6 md:p-8",
        className,
      )}
      {...props}
    >
      <EmptyHeader>
        {icon && (
          <EmptyMedia
            variant="icon"
            className="size-11 rounded-[11px] bg-accent text-accent-foreground"
          >
            {icon}
          </EmptyMedia>
        )}
        <EmptyTitle className="text-base">{title}</EmptyTitle>
        {description && <EmptyDescription>{description}</EmptyDescription>}
      </EmptyHeader>
      {children && <EmptyContent>{children}</EmptyContent>}
    </Empty>
  );
}
