import { headers } from "next/headers";
import { ActionLink } from "@/components/ui/action";
import { notFound, redirect } from "next/navigation";
import { Icon } from "@/components/ui/icon";
import { getActor } from "@/platform/auth/server";
import { listWorkspaces } from "@/features/delivery/queries";
import { CampaignType } from "../../_components/campaign-type";
import { WorkspaceStatus } from "../../_components/workspace-status";

export default async function Collaboration({
  params,
}: {
  params: Promise<{ collaborationId: string }>;
}) {
  const actor = await getActor(await headers());
  if (!actor) redirect("/sign-in");
  const [work] = await listWorkspaces(actor, (await params).collaborationId);
  if (!work) notFound();

  return (
    <>
      <ActionLink
        variant="inline"
        className="back-link"
        href="/workspace"
        arrow="left"
      >
        Workspace
      </ActionLink>
      <div className="page-heading detail-heading">
        <h1>{work.product}</h1>
        <WorkspaceStatus status={work.status} />
      </div>
      <div className="detail-grid">
        <section className="panel detail-panel" aria-labelledby="brief-title">
          <h2 id="brief-title">
            <Icon name="document" /> Agreed brief
          </h2>
          <p className="brief-copy">{work.brief}</p>
        </section>
        <section className="panel detail-panel" aria-labelledby="details-title">
          <h2 id="details-title">Details</h2>
          <dl>
            <div>
              <dt>Campaign type</dt>
              <dd>
                <CampaignType type={work.type} />
              </dd>
            </div>
            <div>
              <dt>Access</dt>
              <dd>
                <Icon name="lock" size={16} /> Participants only
              </dd>
            </div>
          </dl>
        </section>
      </div>
    </>
  );
}
