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
        <a className="skip" href="#main">
          Skip to content
        </a>
        <SiteHeader role={actor?.role ?? null} />
        <main id="main" tabIndex={-1}>
          {children}
        </main>
      </body>
    </html>
  );
}
