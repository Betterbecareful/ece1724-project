import Image from "next/image";
import Link from "next/link";
import type { Actor } from "@/platform/auth/server";
import { SiteNav } from "./site-nav";
import styles from "./navigation.module.css";

/**
 * @param props - The verified actor's role, if signed in.
 * @returns The site brand and navigation for that session.
 */
export function SiteHeader({ role }: { role: Actor["role"] | null }) {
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
        <SiteNav role={role} />
      </div>
    </header>
  );
}
