import type { WorkspaceSummary } from "@/features/delivery/queries";

const labels = {
  awaiting_submission: "Awaiting submission",
  in_review: "In review",
  changes_requested: "Changes requested",
  approved: "Approved",
} satisfies Record<WorkspaceSummary["status"], string>;

/**
 * @param props - The status stored for a collaboration.
 * @returns A text status badge styled by workflow stage.
 */
export function WorkspaceStatus({
  status,
}: {
  status: WorkspaceSummary["status"];
}) {
  return (
    <span className="status-badge" data-status={status}>
      {labels[status]}
    </span>
  );
}
