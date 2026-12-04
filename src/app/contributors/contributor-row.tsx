import Link from "next/link";
import type { PublicProfile } from "@/features/portfolios/queries";

/**
 * @param props - Public profile summary, including platforms and interests.
 * @returns A directory row with a display-name initial, a link to the full portfolio, and the supplied profile fields.
 */
export function ContributorRow({ profile }: { profile: PublicProfile }) {
  return (
    <li className="listing-row contributor-row">
      <span className="avatar" aria-hidden="true">
        {Array.from(profile.displayName.trim())[0]?.toUpperCase()}
      </span>
      <div>
        <div className="profile-name">
          <h2>
            <Link href={`/contributors/${profile.id}`}>{profile.displayName}</Link>
          </h2>
          <div className="tag-list">
            {profile.platforms.map((platform) => (
              <span className="tag" key={platform}>
                {platform}
              </span>
            ))}
          </div>
        </div>
        {profile.interests.length > 0 && (
          <p className="listing-copy">{profile.interests.join(" · ")}</p>
        )}
      </div>
    </li>
  );
}
