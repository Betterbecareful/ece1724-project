import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Briefcase } from "lucide-react";
import { ActionLink } from "@/components/ui/action";
import { getActor } from "@/platform/auth/server";
import { listDeliveryTasks, listWorkspaces } from "@/features/delivery/queries";
import { DeliveryQueue } from "../_components/delivery-queue";
import { EmptyState } from "../_components/empty-state";
import { Listing } from "../_components/listing";
import { LiveUpdates } from "../_components/live-updates";
import { PageHeading } from "../_components/page-heading";
import { WorkspaceRow } from "./workspace-row";

export default async function Workspace() {
  const actor = await getActor(await headers());
  if (!actor) redirect("/sign-in");
  const [workspaces, tasks] = await Promise.all([
    listWorkspaces(actor),
    listDeliveryTasks(actor),
  ]);

  return (
    <>
      <PageHeading
        title="Your workspace"
        description="Open an accepted collaboration to see the agreed brief and current stage."
      />
      <LiveUpdates />
      <DeliveryQueue tasks={tasks} />
      {workspaces.length ? (
        <Listing>
          {workspaces.map((work) => (
            <WorkspaceRow work={work} key={work.id} />
          ))}
        </Listing>
      ) : (
        <EmptyState
          icon={<Briefcase aria-hidden="true" />}
          title="No accepted collaborations yet"
        >
          <ActionLink
            variant="inline"
            className="min-h-11"
            href="/campaigns"
            arrow="right"
          >
            Browse campaigns
          </ActionLink>
        </EmptyState>
      )}
    </>
  );
}
