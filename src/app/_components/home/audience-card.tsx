import { ActionLink } from "@/components/ui/action";
import { Icon } from "@/components/ui/icon";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import { cn } from "@/shared/classnames";
import type { Audience } from "./audiences";

const tones = {
  green: "bg-accent text-accent-foreground",
  neutral: "bg-muted text-[#395047]",
  orange: "bg-flare-tint text-flare",
} satisfies Record<Audience["tone"], string>;

/**
 * @param props - Audience copy, icon, and an optional campaign destination.
 * @returns A launch guide row with a real link when a destination exists.
 */
export function AudienceCard({ audience }: { audience: Audience }) {
  return (
    <li>
      <Item className="items-start gap-x-3 gap-y-1 rounded-none px-0 py-3">
        <ItemMedia
          variant="icon"
          className={cn("size-11 rounded-[11px] border-0", tones[audience.tone])}
        >
          <Icon name={audience.icon} size={20} />
        </ItemMedia>
        <ItemContent className="gap-0.5">
          <ItemTitle>
            <h3 className="text-base">{audience.title}</h3>
          </ItemTitle>
          <ItemDescription className="text-[0.9rem]">
            {audience.description}
          </ItemDescription>
        </ItemContent>
        {"href" in audience && (
          <ItemActions className="max-md:basis-full max-md:pl-14">
            <ActionLink
              className="min-h-11 text-[0.87rem]"
              data-audience-preview={audience.id}
              href={audience.href}
              variant="inline"
              arrow="right"
            >
              {audience.action}
            </ActionLink>
          </ItemActions>
        )}
      </Item>
    </li>
  );
}
