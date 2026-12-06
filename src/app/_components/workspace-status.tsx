import { Badge } from "@/components/ui/badge";
import type { WorkspaceSummary } from "@/features/delivery/queries";

const statuses = {
  awaiting_submission: { label: "Awaiting submission", variant: "warning" },
  in_review: { label: "In review", variant: "info" },
  changes_requested: { label: "Changes requested", variant: "warning" },
  approved: { label: "Approved", variant: "success" },
} as const satisfies Record<WorkspaceSummary["status"], unknown>;

/**
 * @param props - The status stored for a collaboration.
 * @returns A text status badge styled by workflow stage.
 */
export function WorkspaceStatus({
  status,
}: {
  status: WorkspaceSummary["status"];
}) {
  const { label, variant } = statuses[status];
  return <Badge variant={variant}>{label}</Badge>;
}
