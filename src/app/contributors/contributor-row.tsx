import Link from "next/link";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import type { PublicProfile } from "@/features/portfolios/queries";
import { cn } from "@/shared/classnames";
import { listingRow } from "../_components/listing";

/**
 * @param props - Public profile summary, including platforms and interests.
 * @returns A directory row with a display-name initial, a link to the full portfolio, and the supplied profile fields.
 */
export function ContributorRow({ profile }: { profile: PublicProfile }) {
  return (
    <li>
      <Item className={cn(listingRow, "gap-5 max-[480px]:gap-3")}>
        <ItemMedia>
          <Avatar aria-hidden="true" className="size-11">
            <AvatarFallback className="bg-accent text-base font-extrabold text-accent-foreground">
              {Array.from(profile.displayName.trim())[0]?.toUpperCase()}
            </AvatarFallback>
          </Avatar>
        </ItemMedia>
        <ItemContent className="min-w-0">
          <ItemTitle className="flex-wrap gap-x-2.5 gap-y-1.5">
            <h2 className="text-[1.16rem] wrap-anywhere">
              <Link
                href={`/contributors/${profile.id}`}
                className="underline-offset-4 hover:underline focus-visible:underline"
              >
                {profile.displayName}
              </Link>
            </h2>
            {profile.platforms.map((platform) => (
              <Badge variant="neutral" key={platform}>
                {platform}
              </Badge>
            ))}
          </ItemTitle>
          {profile.interests.length > 0 && (
            <ItemDescription className="text-base wrap-anywhere">
              {profile.interests.join(" · ")}
            </ItemDescription>
          )}
        </ItemContent>
      </Item>
    </li>
  );
}
