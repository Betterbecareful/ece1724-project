import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import "@fontsource-variable/dm-sans";
import "./globals.css";
import { getActor } from "@/platform/auth/server";
import { SiteHeader } from "./_components/navigation/site-header";

export const metadata: Metadata = {
  title: "LaunchBridge",
  description:
    "Find early users, beta testers, and UGC creators for your product launch.",
  icons: { icon: "/brand/launchbridge-mark.svg" },
};

export default async function Layout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const hasCookies = (await cookies()).getAll().length > 0;
  const actor =
    hasCookies && process.env.DATABASE_URL
      ? await getActor(await headers())
      : null;

  return (
    <html lang="en">
      <body>
        <a
          className="fixed top-3 left-3 z-20 -translate-y-[200%] bg-card p-3 focus:translate-y-0"
          href="#main"
        >
          Skip to content
        </a>
        <SiteHeader role={actor?.role ?? null} />
        <main
          id="main"
          tabIndex={-1}
          className="mx-auto w-[min(calc(100%-2*var(--gutter)),var(--container))] scroll-mt-20 pt-[clamp(2.25rem,5.5vw,4.75rem)] pb-18"
        >
          {children}
        </main>
      </body>
    </html>
  );
}
