import { FlaskConical, Video } from "lucide-react";
import { Badge } from "@/components/ui/badge";

/**
 * @param props - Campaign type from the campaign or agreed collaboration brief.
 * @returns A labeled badge shared by public results and private workspaces.
 */
export function CampaignType({ type }: { type: "ugc" | "beta" }) {
  const Glyph = type === "beta" ? FlaskConical : Video;
  return (
    <Badge variant={type}>
      <Glyph aria-hidden="true" className="size-[15px] flex-none" />
      {type === "beta" ? "Beta testing" : "UGC content"}
    </Badge>
  );
}
