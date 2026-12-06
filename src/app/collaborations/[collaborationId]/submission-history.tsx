import { Badge } from "@/components/ui/badge";
import type { SubmissionVersion } from "@/features/delivery/queries";
import { cn } from "@/shared/classnames";

const dateFormat = new Intl.DateTimeFormat("en-CA", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});

/**
 * @param props - Every submitted version for the collaboration, oldest first.
 * @returns A version timeline showing each deliverable, its private image previews, and the feedback that addressed it, newest first.
 */
export function SubmissionHistory({
  submissions,
}: {
  submissions: SubmissionVersion[];
}) {
  if (!submissions.length)
    return (
      <p className="mt-2.5 text-muted-foreground">No versions submitted yet.</p>
    );
  return (
    <ol className="mt-4 grid" reversed>
      {[...submissions].reverse().map((submission) => (
        <li
          key={submission.id}
          aria-labelledby={"version-" + submission.version}
          className="relative ml-2 border-l-2 border-[var(--line)] pb-6 pl-6 before:absolute before:top-1.5 before:-left-[0.45rem] before:size-3 before:rounded-full before:border-2 before:border-[var(--brand)] before:bg-[var(--surface)] before:content-[''] last:pb-0"
        >
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h3 id={"version-" + submission.version} className="text-[1.05rem]">
              Version {submission.version}
            </h3>
            <span className="text-[0.84rem] text-muted-foreground">
              Submitted {dateFormat.format(submission.submittedAt)} UTC
            </span>
          </div>
          <div className="mt-2 whitespace-pre-wrap [overflow-wrap:anywhere]">
            {submission.contentUrl ? (
              <a
                href={submission.contentUrl}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="text-[var(--brand)] underline underline-offset-4"
              >
                {submission.contentUrl}
              </a>
            ) : (
              submission.report
            )}
          </div>
          {submission.attachmentIds.length > 0 && (
            <ul className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(120px,1fr))] gap-2">
              {submission.attachmentIds.map((assetId, index) => (
                <li key={assetId}>
                  <a
                    href={`/api/assets/${assetId}?variant=original`}
                    className="block rounded-[var(--control-radius)] focus-visible:outline-3 focus-visible:outline-[var(--focus)]"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`/api/assets/${assetId}?variant=thumbnail`}
                      alt={`Version ${submission.version} image ${index + 1}`}
                      loading="lazy"
                      className="aspect-[4/3] w-full rounded-[var(--control-radius)] bg-[var(--paper)] object-cover"
                    />
                  </a>
                </li>
              ))}
            </ul>
          )}
          {submission.review ? (
            <div
              className={cn(
                "mt-3 rounded-[var(--control-radius)] px-3.5 py-3",
                submission.review.decision === "approve"
                  ? "bg-[var(--brand-tint)]"
                  : "bg-[var(--flare-tint)]",
              )}
            >
              <div className="flex flex-wrap items-center gap-2">
                <Badge
                  variant={
                    submission.review.decision === "approve"
                      ? "success"
                      : "warning"
                  }
                  className="bg-[var(--surface)]"
                >
                  {submission.review.decision === "approve"
                    ? "Approved"
                    : "Changes requested"}
                </Badge>
                <span className="text-[0.84rem] text-muted-foreground">
                  {dateFormat.format(submission.review.reviewedAt)} UTC
                </span>
              </div>
              {submission.review.feedback && (
                <p className="mt-1.5 whitespace-pre-wrap [overflow-wrap:anywhere]">
                  {submission.review.feedback}
                </p>
              )}
            </div>
          ) : (
            <Badge variant="info" className="mt-3">
              Awaiting review
            </Badge>
          )}
        </li>
      ))}
    </ol>
  );
}
