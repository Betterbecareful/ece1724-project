import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ActionLink } from "@/components/ui/action";
import { Icon } from "@/components/ui/icon";
import { getActor } from "@/platform/auth/server";
import { listWorkspaces } from "@/features/delivery/queries";
import { WorkspaceRow } from "./workspace-row";

export default async function Workspace() {
  const actor = await getActor(await headers());
  if (!actor) redirect("/sign-in");
  const workspaces = await listWorkspaces(actor);

  return (
    <>
      <div className="page-heading">
        <h1>Your workspace</h1>
        <p>
          Open an accepted collaboration to see the agreed brief and current
          stage.
        </p>
      </div>
      {workspaces.length ? (
        <ul className="listing">
          {workspaces.map((work) => (
            <WorkspaceRow work={work} key={work.id} />
          ))}
        </ul>
      ) : (
        <div className="empty-state">
          <span className="icon-tile" data-tone="green">
            <Icon name="briefcase" />
          </span>
          <h2>No accepted collaborations yet</h2>
          <ActionLink variant="inline" href="/campaigns" arrow="right">
            Browse campaigns
          </ActionLink>
        </div>
      )}
    </>
  );
}
