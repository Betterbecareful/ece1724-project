import { Icon } from "@/components/ui/icon";

/**
 * @param props - Campaign type from the campaign or agreed collaboration brief.
 * @returns A labeled badge shared by public results and private workspaces.
 */
export function CampaignType({ type }: { type: "ugc" | "beta" }) {
  return (
    <span className="type-badge" data-type={type}>
      <Icon name={type === "beta" ? "flask" : "video"} size={15} />
      {type === "beta" ? "Beta testing" : "UGC content"}
    </span>
  );
}
