import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import type { WorkspaceSummary } from "@/features/delivery/queries";
import { CampaignType } from "../_components/campaign-type";
import { WorkspaceStatus } from "../_components/workspace-status";
import styles from "./workspace-row.module.css";

/**
 * @param props - A collaboration already scoped to the signed-in participant.
 * @returns A link to the private brief with its current workflow status.
 */
export function WorkspaceRow({ work }: { work: WorkspaceSummary }) {
  return (
    <li>
      <Link
        className={"listing-row " + styles.row}
        href={"/collaborations/" + encodeURIComponent(work.id)}
      >
        <div>
          <CampaignType type={work.type} />
          <h2>{work.product}</h2>
          <p className="listing-copy">{work.brief}</p>
        </div>
        <div className={styles.end}>
          <WorkspaceStatus status={work.status} />
          <Icon name="arrowRight" className={styles.arrow} />
        </div>
      </Link>
    </li>
  );
}
