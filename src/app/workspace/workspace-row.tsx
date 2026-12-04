import Link from "next/link";
import { ArrowRight } from "lucide-react";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemTitle,
} from "@/components/ui/item";
import type { WorkspaceSummary } from "@/features/delivery/queries";
import { accentProps } from "@/shared/accent";
import { cn } from "@/shared/classnames";
import { CampaignType } from "../_components/campaign-type";
import { listingRow } from "../_components/listing";
import { WorkspaceStatus } from "../_components/workspace-status";

/**
 * @param props - A collaboration already scoped to the signed-in participant.
 * @returns A link to the private brief with its current workflow status.
 */
export function WorkspaceRow({ work }: { work: WorkspaceSummary }) {
  return (
    <li {...accentProps(work.productId)}>
      <Item
        asChild
        className={cn(
          listingRow,
          "group/row justify-between gap-5 focus-visible:ring-inset active:bg-accent max-[480px]:flex-col max-[480px]:items-start max-[480px]:gap-3.5",
        )}
      >
        <Link href={"/collaborations/" + encodeURIComponent(work.id)}>
          <ItemContent className="min-w-0">
            <CampaignType type={work.type} />
            <ItemTitle className="mt-1">
              <h2 className="text-[1.16rem] wrap-anywhere">{work.product}</h2>
            </ItemTitle>
            <ItemDescription className="text-base wrap-anywhere">
              {work.brief}
            </ItemDescription>
          </ItemContent>
          <ItemActions className="flex-none gap-4 text-primary max-[480px]:w-full max-[480px]:justify-between">
            <WorkspaceStatus status={work.status} />
            <ArrowRight
              aria-hidden="true"
              className="size-5 transition-transform duration-[180ms] ease-soft group-hover/row:translate-x-[3px] motion-reduce:transition-none"
            />
          </ItemActions>
        </Link>
      </Item>
    </li>
  );
}
