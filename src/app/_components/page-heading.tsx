import type { ComponentProps, ReactNode } from "react";
import { ActionLink } from "@/components/ui/action";

/**
 * @param props - Page title, optional lead paragraph, and optional badges or actions beside the title.
 * @returns The heading block that opens every page.
 */
export function PageHeading({
  title,
  description,
  children,
}: {
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="mb-[1.65rem]">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <h1>{title}</h1>
        {children}
      </div>
      {description && (
        <p className="mt-2 text-muted-foreground">{description}</p>
      )}
    </div>
  );
}

/**
 * @param props - Destination and label of the parent page.
 * @returns The back link shown above a page heading.
 */
export function BackLink({
  href,
  children,
}: Pick<ComponentProps<typeof ActionLink>, "href" | "children">) {
  return (
    <ActionLink
      variant="inline"
      arrow="left"
      className="mb-3 min-h-11"
      href={href}
    >
      {children}
    </ActionLink>
  );
}
