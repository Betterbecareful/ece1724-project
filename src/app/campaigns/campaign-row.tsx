import { ActionLink } from "@/components/ui/action";
import { Icon } from "@/components/ui/icon";
import type { CampaignSummary } from "@/features/recruitment/queries";
import { CampaignType } from "../_components/campaign-type";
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
  const status = expired
    ? "Applications closed"
    : full
      ? "Campaign full"
      : campaign.remainingSlots === 1
        ? "1 slot available"
        : `${campaign.remainingSlots} slots available`;

  return (
    <div className="campaign-availability">
      <p className="availability" data-open={!expired && !full}>
        {status}
      </p>
      {!expired && !full && (
        <p className="listing-meta">
          <Icon name="calendar" size={15} />
          <span>Apply by <Deadline value={campaign.deadline} /></span>
        </p>
      )}
    </div>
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
    <li className="listing-row campaign-row">
      <div>
        <CampaignType type={campaign.type} />
        <h2>
          <ActionLink variant="inline" href={campaignPath(campaign.id)} arrow="right">
            {campaign.product}
          </ActionLink>
        </h2>
        <p className="listing-copy">{campaign.brief}</p>
        <div className="tag-list">
          <span className="tag">{campaign.platform}</span>
          <span className="tag">{campaign.category}</span>
        </div>
      </div>
      <Availability campaign={campaign} now={now} />
    </li>
  );
}
