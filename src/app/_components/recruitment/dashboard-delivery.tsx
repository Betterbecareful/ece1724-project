import type {
  DeliveryTask,
  WorkspaceSummary,
} from "@/features/delivery/queries";
import { WorkspaceRow } from "../../workspace/workspace-row";
import { DeliveryQueue } from "../delivery-queue";
import { EmptyState } from "../empty-state";
import { Listing } from "../listing";
import { LiveUpdates } from "../live-updates";

export function DashboardDelivery({
  workspaces,
  tasks,
}: {
  workspaces: WorkspaceSummary[];
  tasks: DeliveryTask[];
}) {
  return (
    <>
      <LiveUpdates />
      <DeliveryQueue tasks={tasks} />
      <section className="mb-8" aria-labelledby="dashboard-collaborations">
        <h2 id="dashboard-collaborations" className="mb-3 text-lg">
          Collaborations
        </h2>
        {workspaces.length ? (
          <Listing>
            {workspaces.map((work) => (
              <WorkspaceRow work={work} key={work.id} />
            ))}
          </Listing>
        ) : (
          <EmptyState title="No accepted collaborations yet." />
        )}
      </section>
    </>
  );
}
