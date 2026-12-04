import { ActionLink } from "@/components/ui/action";

/**
 * Shown for unknown URLs and for records the viewer may not open, such as another team's workspace.
 * The copy is the same in both cases, so a 404 never confirms that a private record exists.
 * @returns The not-found message with links back into the public pages.
 */
export default function NotFound() {
  return (
    <section className="panel auth-panel" aria-labelledby="not-found-title">
      <p className="text-sm font-semibold text-muted-foreground">404</p>
      <h1 id="not-found-title" className="mt-1">
        Page not found
      </h1>
      <p className="mt-3 text-muted-foreground">
        This page doesn&apos;t exist, or your account can&apos;t open it.
      </p>
      <div className="mt-6 flex flex-wrap gap-2.5">
        <ActionLink href="/campaigns">Browse campaigns</ActionLink>
        <ActionLink variant="outline" href="/">
          Home
        </ActionLink>
      </div>
    </section>
  );
}
