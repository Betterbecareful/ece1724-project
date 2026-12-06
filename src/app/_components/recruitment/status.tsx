import { Badge } from "@/components/ui/badge";
import type {
  ApplicationStatus,
  CampaignStatus,
} from "@/features/recruitment/contract";

const campaigns = {
  draft: { label: "Draft", variant: "warning" },
  open: { label: "Open", variant: "success" },
  closed: { label: "Closed", variant: "neutral" },
} as const;

const applications = {
  pending: { label: "Pending", variant: "warning" },
  accepted: { label: "Accepted", variant: "success" },
  rejected: { label: "Rejected", variant: "neutral" },
} as const;

export function CampaignStatusBadge({ status }: { status: CampaignStatus }) {
  const { label, variant } = campaigns[status];
  return <Badge variant={variant}>{label}</Badge>;
}

export function ApplicationStatusBadge({
  status,
}: {
  status: ApplicationStatus;
}) {
  const { label, variant } = applications[status];
  return <Badge variant={variant}>{label}</Badge>;
}
