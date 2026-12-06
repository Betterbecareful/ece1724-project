import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import type { DeliveryTask } from "@/features/delivery/queries";
import { CampaignType } from "./campaign-type";
import { Badge } from "@/components/ui/badge";
import { accentProps } from "@/shared/accent";

const prompts = {
  submit: () => "Submit your first version",
  revise: (task: DeliveryTask) =>
    `Changes requested on version ${task.latestVersion}`,
  review: (task: DeliveryTask) => `Review version ${task.latestVersion}`,
} satisfies Record<DeliveryTask["action"], (task: DeliveryTask) => string>;

/**
 * Delivery section composed into the workspace and the role dashboards.
 * @param props - Tasks from `listDeliveryTasks`, already scoped to the signed-in participant.
 * @returns A list of collaborations waiting on this viewer, or nothing when the queue is empty.
 */
export function DeliveryQueue({ tasks }: { tasks: DeliveryTask[] }) {
  if (!tasks.length) return null;
  return (
    <section aria-labelledby="delivery-queue-title" className="mb-8">
      <h2 id="delivery-queue-title" className="mb-3 text-lg">
        Needs your attention
      </h2>
      <ul className="listing">
        {tasks.map((task) => (
          <li key={task.id} {...accentProps(task.productId)}>
            <Link
              className="listing-row justify-between hover:bg-accent/50 focus-visible:-outline-offset-[3px]"
              href={"/collaborations/" + encodeURIComponent(task.id)}
            >
              <div>
                <CampaignType type={task.type} />
                <h2>{task.product}</h2>
                <p className="listing-copy">{prompts[task.action](task)}</p>
              </div>
              <span className="flex flex-none items-center gap-3 text-[var(--brand)]">
                <Badge variant={task.action === "review" ? "info" : "warning"}>
                  {task.action === "review" ? "Your review" : "Your turn"}
                </Badge>
                <Icon name="arrowRight" />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
