import { Banknote, CalendarDays } from "lucide-react";
import { ActionLink } from "@/components/ui/action";
import { Badge } from "@/components/ui/badge";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemTitle,
} from "@/components/ui/item";
import type { CampaignSummary } from "@/features/recruitment/queries";
import { accentProps } from "@/shared/accent";
import { cn } from "@/shared/classnames";
import { formatMoney } from "@/shared/currency";
import { CampaignType } from "../_components/campaign-type";
import { listingRow } from "../_components/listing";
import { Deadline } from "../_components/recruitment/deadline";
import { campaignPath } from "../_components/recruitment/links";

function Availability({
  campaign,
  now,
}: {
  campaign: CampaignSummary;
  now: number;
}) {
  const expired = campaign.deadline.getTime() <= now;
  const full = campaign.remainingSlots <= 0;
  const open = !expired && !full;
  const status = expired
    ? "Applications closed"
    : full
      ? "Campaign full"
      : campaign.remainingSlots === 1
        ? "1 slot available"
        : `${campaign.remainingSlots} slots available`;

  return (
    <ItemActions className="flex-none flex-col items-end gap-1 max-[480px]:items-start">
      <p
        className={cn(
          "text-[0.92rem] font-bold",
          open ? "text-primary" : "text-muted-foreground",
        )}
      >
        {status}
      </p>
      {open && (
        <p className="flex items-center gap-1.5 text-[0.86rem] text-muted-foreground">
          <CalendarDays aria-hidden="true" className="size-[15px] flex-none" />
          <span>
            Apply by <Deadline value={campaign.deadline} />
          </span>
        </p>
      )}
    </ItemActions>
  );
}

/**
 * @param props - Public campaign data and a shared timestamp, in milliseconds, for deadline evaluation.
 * @returns A directory row with availability derived from the supplied time and slot count.
 */
export function CampaignRow({
  campaign,
  now,
}: {
  campaign: CampaignSummary;
  now: number;
}) {
  return (
    <li {...accentProps(campaign.productId)}>
      <Item
        className={cn(
          listingRow,
          "justify-between gap-5 max-[480px]:flex-col max-[480px]:items-start max-[480px]:gap-3.5",
        )}
      >
        <ItemContent className="min-w-0">
          <CampaignType type={campaign.type} />
          <ItemTitle className="mt-1">
            <h2 className="text-[1.16rem]">
              <ActionLink
                variant="inline"
                href={campaignPath(campaign.id)}
                arrow="right"
              >
                {campaign.product}
              </ActionLink>
            </h2>
          </ItemTitle>
          <ItemDescription className="text-base wrap-anywhere">
            {campaign.brief}
          </ItemDescription>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <Badge variant="neutral">{campaign.platform}</Badge>
            <Badge variant="neutral">{campaign.category}</Badge>
            {campaign.pay && (
              <Badge variant="success">
                <Banknote aria-hidden="true" className="size-[15px] flex-none" />
                {formatMoney(campaign.pay.amountMinor, campaign.pay.currency)}{" "}
                per {campaign.type === "beta" ? "tester" : "creator"}
              </Badge>
            )}
          </div>
        </ItemContent>
        <Availability campaign={campaign} now={now} />
      </Item>
    </li>
  );
}
