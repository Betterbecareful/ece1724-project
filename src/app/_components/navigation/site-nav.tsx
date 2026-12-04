"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Actor } from "@/platform/auth/server";
import { SignOut, useSignOut } from "../account-form";

const links = [
  { href: "/campaigns", label: "Campaigns" },
  { href: "/contributors", label: "Contributors" },
  { href: "/workspace", label: "Workspace" },
];

const menuItem =
  "min-h-11 px-2.5 text-[0.91rem] font-medium aria-[current]:bg-accent aria-[current]:font-bold aria-[current]:text-primary";

/**
 * @param props - The verified actor's role, if signed in.
 * @returns Primary navigation with an active section: inline links from 768 px, a shadcn/ui dropdown menu below.
 */
export function SiteNav({ role }: { role: Actor["role"] | null }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const { signOut, failed } = useSignOut();
  const visibleLinks = (
    role
      ? [...links, { href: "/" + role, label: "Dashboard" }]
      : links.slice(0, 2)
  ).map((link) => {
    const current =
      pathname === link.href ||
      pathname.startsWith(link.href + "/") ||
      (link.href === "/workspace" && pathname.startsWith("/collaborations/"));
    return {
      ...link,
      current: current
        ? pathname === link.href
          ? ("page" as const)
          : ("location" as const)
        : undefined,
    };
  });

  return (
    <>
      <nav
        aria-label="Main navigation"
        className="hidden items-center gap-[clamp(1rem,4vw,2.5rem)] text-[0.91rem] md:flex"
      >
        <div className="flex items-center gap-2">
          {visibleLinks.map(({ href, label, current }) => (
            <Link
              key={href}
              href={href}
              aria-current={current}
              className="relative inline-flex min-h-11 items-center px-2.5 font-medium text-muted-foreground hover:text-primary aria-[current]:font-bold aria-[current]:text-primary aria-[current]:after:absolute aria-[current]:after:inset-x-2.5 aria-[current]:after:bottom-1 aria-[current]:after:h-0.5 aria-[current]:after:rounded-full aria-[current]:after:bg-primary"
            >
              {label}
            </Link>
          ))}
        </div>
        <div className="flex items-center gap-2">
          {role ? (
            <SignOut />
          ) : (
            <>
              <Button asChild variant="ghost" className="text-primary">
                <Link href="/sign-in">Sign in</Link>
              </Button>
              <Button asChild>
                <Link href="/sign-up">Create account</Link>
              </Button>
            </>
          )}
        </div>
      </nav>
      <DropdownMenu open={open} onOpenChange={setOpen}>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" className="w-[6.2rem] md:hidden">
            {open ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
            {open ? "Close" : "Menu"}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          sideOffset={8}
          aria-label="Main navigation"
          className="w-[min(24rem,calc(100vw-2*var(--gutter)))] rounded-panel p-2.5 md:hidden"
        >
          <DropdownMenuGroup>
            {visibleLinks.map(({ href, label, current }) => (
              <DropdownMenuItem asChild className={menuItem} key={href}>
                <Link href={href} aria-current={current}>
                  {label}
                </Link>
              </DropdownMenuItem>
            ))}
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          {role ? (
            <>
              <DropdownMenuItem
                className={menuItem + " justify-center text-primary"}
                onSelect={(event) => {
                  event.preventDefault();
                  void signOut();
                }}
              >
                Sign out
              </DropdownMenuItem>
              {failed && (
                <p role="alert" className="px-2.5 py-2 text-sm">
                  Sign-out failed.
                </p>
              )}
            </>
          ) : (
            <DropdownMenuGroup>
              <DropdownMenuItem asChild className={menuItem}>
                <Link href="/sign-in">Sign in</Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild className={menuItem}>
                <Link href="/sign-up">Create account</Link>
              </DropdownMenuItem>
            </DropdownMenuGroup>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );
}
