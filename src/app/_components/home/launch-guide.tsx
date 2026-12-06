import { AudienceCard } from "./audience-card";
import { audiences } from "./audiences";
import { LaunchNetwork } from "./launch-network";

/**
 * @returns The secondary launch guide with audience links and a matching decorative network.
 */
export function LaunchGuide() {
  return (
    <section
      className="group/guide mt-12 grid items-center gap-[clamp(1.5rem,5vw,3.5rem)] border-t pt-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,260px)]"
      aria-labelledby="launch-guide-title"
    >
      <div>
        <h2 id="launch-guide-title">How to get involved</h2>
        <ul className="mt-2.5 divide-y">
          {audiences.map((audience) => (
            <AudienceCard audience={audience} key={audience.id} />
          ))}
        </ul>
      </div>
      <div className="hidden lg:block">
        <LaunchNetwork />
      </div>
    </section>
  );
}
