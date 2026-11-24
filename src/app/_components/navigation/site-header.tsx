import Image from "next/image";
import Link from "next/link";
import { SiteNav } from "./site-nav";
import styles from "./navigation.module.css";

/**
 * @param props - Whether the current request has an authenticated actor.
 * @returns The site brand and navigation for that session.
 */
export function SiteHeader({ signedIn }: { signedIn: boolean }) {
  return (
    <header className={styles.header}>
      <div className={styles.bar}>
        <Link href="/" className={styles.brand}>
          <Image
            src="/brand/launchbridge-mark.svg"
            alt=""
            width={34}
            height={34}
          />
          LaunchBridge
        </Link>
        <SiteNav signedIn={signedIn} />
      </div>
    </header>
  );
}
