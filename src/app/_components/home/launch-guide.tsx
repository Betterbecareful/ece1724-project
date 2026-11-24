import { AudienceCard } from "./audience-card";
import { audiences } from "./audiences";
import { LaunchNetwork } from "./launch-network";
import styles from "./launch-guide.module.css";

/**
 * @returns The secondary launch guide with audience links and a matching decorative network.
 */
export function LaunchGuide() {
  return (
    <section className={styles.guide} aria-labelledby="launch-guide-title">
      <div>
        <h2 id="launch-guide-title">How to get involved</h2>
        <ul className={styles.list}>
          {audiences.map((audience) => (
            <AudienceCard audience={audience} key={audience.id} />
          ))}
        </ul>
      </div>
      <div className={styles.art}>
        <LaunchNetwork />
      </div>
    </section>
  );
}
