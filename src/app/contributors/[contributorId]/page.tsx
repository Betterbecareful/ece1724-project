import { notFound } from "next/navigation";
import { ActionLink } from "@/components/ui/action";
import { Badge } from "@/components/ui/badge";
import { getProfile } from "@/features/portfolios/queries";
import styles from "./profile.module.css";

export default async function ContributorProfile({
  params,
}: {
  params: Promise<{ contributorId: string }>;
}) {
  const profile = await getProfile((await params).contributorId);
  if (!profile) notFound();

  return (
    <>
      <ActionLink variant="inline" className="back-link" href="/contributors" arrow="left">
        Contributors
      </ActionLink>
      <div className="page-heading detail-heading">
        <h1>{profile.displayName}</h1>
        <div className="flex flex-wrap items-center gap-1.5">
          {profile.platforms.map((platform) => (
            <Badge variant="neutral" key={platform}>
              {platform}
            </Badge>
          ))}
        </div>
      </div>
      <div className="detail-grid">
        <section className="panel detail-panel" aria-labelledby="about-title">
          <h2 id="about-title">About</h2>
          <p className="brief-copy">{profile.bio || "No bio yet."}</p>
          {profile.interests.length > 0 && (
            <p className="listing-copy">Interests: {profile.interests.join(" · ")}</p>
          )}
        </section>
        <section className="panel detail-panel" aria-labelledby="links-title">
          <h2 id="links-title">Links</h2>
          {profile.links.length ? (
            <ul className={styles.links}>
              {profile.links.map((link) => (
                <li key={link.url}>
                  <a href={link.url} rel="noopener noreferrer nofollow" target="_blank">
                    {link.label || link.url}
                  </a>
                </li>
              ))}
            </ul>
          ) : (
            <p>No links yet.</p>
          )}
        </section>
      </div>
      <section className={`panel detail-panel ${styles.portfolio}`} aria-labelledby="portfolio-title">
        <h2 id="portfolio-title">Portfolio</h2>
        {profile.portfolio.length ? (
          <ul className={styles.grid}>
            {profile.portfolio.map((image, index) => (
              <li key={image.assetId}>
                <a href={`/api/assets/${image.assetId}?variant=original`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`/api/assets/${image.assetId}?variant=thumbnail`}
                    alt={`${profile.displayName} portfolio image ${index + 1}`}
                    width={image.width}
                    height={image.height}
                    loading="lazy"
                  />
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <p className="empty-state">No portfolio images yet.</p>
        )}
      </section>
    </>
  );
}
