import Image from "next/image";
import Link from "next/link";
import type { Actor } from "@/platform/auth/server";
import { SiteNav } from "./site-nav";

/**
 * @param props - The verified actor's role, if signed in.
 * @returns The site brand and navigation for that session.
 */
export function SiteHeader({ role }: { role: Actor["role"] | null }) {
  return (
    <header className="sticky top-0 z-10 border-b bg-card">
      <div className="mx-auto flex min-h-14 w-[min(calc(100%-2*var(--gutter)),var(--container))] items-center justify-between gap-4 md:min-h-16">
        <Link
          href="/"
          className="flex min-h-11 items-center gap-2.5 text-[1.15rem] font-extrabold tracking-[-0.04em]"
        >
          <Image
            src="/brand/launchbridge-mark.svg"
            alt=""
            width={34}
            height={34}
            className="flex-none"
          />
          LaunchBridge
        </Link>
        <SiteNav role={role} />
      </div>
    </header>
  );
}
