import { ActionLink } from "@/components/ui/action";
import { Icon } from "@/components/ui/icon";
import type { Audience } from "./audiences";
import styles from "./audience-card.module.css";

/**
 * @param props - Audience copy, icon, and an optional campaign destination.
 * @returns A launch guide row with a real link when a destination exists.
 */
export function AudienceCard({ audience }: { audience: Audience }) {
  return (
    <li className={styles.card}>
      <span className="icon-tile" data-tone={audience.tone}>
        <Icon name={audience.icon} size={20} />
      </span>
      <div>
        <h3>{audience.title}</h3>
        <p>{audience.description}</p>
      </div>
      {"href" in audience && (
        <ActionLink
          className={styles.link}
          data-audience-preview={audience.id}
          href={audience.href}
          variant="inline"
          arrow="right"
        >
          {audience.action}
        </ActionLink>
      )}
    </li>
  );
}
