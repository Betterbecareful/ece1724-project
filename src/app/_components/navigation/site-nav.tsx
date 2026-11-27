"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ActionLink, Button } from "@/components/ui/action";
import type { Actor } from "@/platform/auth/server";
import { SignOut } from "../account-form";
import { MenuGlyph } from "./menu-glyph";
import styles from "./navigation.module.css";

const links = [
  { href: "/campaigns", label: "Campaigns" },
  { href: "/contributors", label: "Contributors" },
  { href: "/workspace", label: "Workspace" },
];

/**
 * @param props - The verified actor's role, if signed in.
 * @returns Primary navigation with an active section and a keyboard-accessible mobile disclosure.
 */
export function SiteNav({ role }: { role: Actor["role"] | null }) {
  const pathname = usePathname();
  const [menu, setMenu] = useState({ open: false, animate: false });
  const toggle = useRef<HTMLButtonElement>(null);
  const container = useRef<HTMLDivElement>(null);
  const visibleLinks = role
    ? [...links, { href: "/" + role, label: "Dashboard" }]
    : links.slice(0, 2);

  function close() {
    setMenu({ open: false, animate: false });
  }

  useEffect(() => {
    if (!menu.open) return;

    function handleEscape(event: KeyboardEvent) {
      if (event.key !== "Escape" || !toggle.current?.getClientRects().length)
        return;
      event.preventDefault();
      close();
      toggle.current.focus();
    }

    function handleOutsidePress(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !container.current?.contains(event.target)
      )
        close();
    }

    document.addEventListener("keydown", handleEscape);
    document.addEventListener("pointerdown", handleOutsidePress);
    window.addEventListener("popstate", close);
    return () => {
      document.removeEventListener("keydown", handleEscape);
      document.removeEventListener("pointerdown", handleOutsidePress);
      window.removeEventListener("popstate", close);
    };
  }, [menu.open]);

  return (
    <div ref={container}>
      <Button
        ref={toggle}
        variant="outline"
        className={styles.toggle}
        aria-expanded={menu.open}
        aria-controls="site-navigation"
        onClick={(event) =>
          setMenu({ open: !menu.open, animate: event.detail > 0 })
        }
      >
        <MenuGlyph open={menu.open} animate={menu.animate} />
        <span>{menu.open ? "Close" : "Menu"}</span>
      </Button>
      <nav
        id="site-navigation"
        className={styles.navigation}
        aria-label="Main navigation"
        data-open={menu.open}
        data-animate={menu.animate}
      >
        <div className={styles.links}>
          {visibleLinks.map(({ href, label }) => {
            const current =
              pathname === href ||
              pathname.startsWith(href + "/") ||
              (href === "/workspace" &&
                pathname.startsWith("/collaborations/"));

            return (
              <Link
                key={href}
                href={href}
                aria-current={
                  current
                    ? pathname === href
                      ? "page"
                      : "location"
                    : undefined
                }
                onNavigate={close}
              >
                {label}
              </Link>
            );
          })}
        </div>
        <div className={styles.actions}>
          {role ? (
            <SignOut />
          ) : (
            <>
              <ActionLink variant="quiet" href="/sign-in" onNavigate={close}>
                Sign in
              </ActionLink>
              <ActionLink href="/sign-up" onNavigate={close}>
                Create account
              </ActionLink>
            </>
          )}
        </div>
      </nav>
    </div>
  );
}
