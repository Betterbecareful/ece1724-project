"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { DeliveryEvent } from "@/features/delivery/events";
import { cn } from "@/shared/classnames";

type VisibleEvent = Omit<DeliveryEvent, "actorId"> & { self: boolean };
type Connection = "connecting" | "live" | "offline";

function describe(event: VisibleEvent) {
  switch (event.kind) {
    case "opened":
      return "A new collaboration was added to your workspace.";
    case "submitted":
      return `Version ${event.version} was submitted for review.`;
    case "changes_requested":
      return `Changes were requested on version ${event.version}.`;
    case "approved":
      return `Version ${event.version} was approved.`;
  }
}

/**
 * Keep server-rendered delivery data current without a manual reload.
 * Listens to the delivery event stream and re-renders the page when a relevant change commits.
 * @param props - Optional collaboration ID to limit updates to one workspace; omit to follow every collaboration the viewer is in.
 * @returns A connection indicator and a polite live-region message for changes made by the other participant.
 */
export function LiveUpdates({ collaborationId }: { collaborationId?: string }) {
  const router = useRouter();
  const [connection, setConnection] = useState<Connection>("connecting");
  const [message, setMessage] = useState("");

  useEffect(() => {
    const source = new EventSource("/api/delivery/events");
    source.addEventListener("ready", () => {
      setConnection("live");
      // Events are not replayed: anything committed before this stream opened, or while it was
      // reconnecting, was never sent. Re-read the page so it cannot stay stale behind a "live" badge.
      router.refresh();
    });
    source.addEventListener("unavailable", () => {
      setConnection("offline");
      source.close();
    });
    source.addEventListener("delivery", (raw) => {
      const event = JSON.parse(
        (raw as MessageEvent<string>).data,
      ) as VisibleEvent;
      if (collaborationId && event.collaborationId !== collaborationId) return;
      router.refresh();
      // Your own change already shows in the form, so drop the other participant's older message.
      setMessage(event.self ? "" : describe(event));
    });
    source.onerror = () =>
      setConnection(
        source.readyState === EventSource.CLOSED ? "offline" : "connecting",
      );
    return () => source.close();
  }, [collaborationId, router]);

  return (
    <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
      <span
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-semibold",
          connection === "live"
            ? "bg-[var(--brand-tint)] text-[var(--brand)]"
            : "bg-[var(--line)] text-muted-foreground",
        )}
      >
        <span
          aria-hidden
          className={cn(
            "size-2 rounded-full",
            connection === "live"
              ? "bg-[var(--brand)] motion-safe:animate-pulse"
              : "bg-[var(--control-line)]",
          )}
        />
        {connection === "live"
          ? "Live updates on"
          : connection === "connecting"
            ? "Connecting…"
            : "Live updates off"}
      </span>
      <p aria-live="polite" className="font-semibold text-[var(--brand)]">
        {message}
      </p>
    </div>
  );
}
