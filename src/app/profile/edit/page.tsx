import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getActor } from "@/platform/auth/server";
import { getMyProfile } from "@/features/portfolios/queries";
import { ProfileEditor } from "./profile-editor";

export default async function EditProfile() {
  const actor = await getActor(await headers());
  if (!actor) redirect("/sign-in");
  if (actor.role !== "contributor")
    return (
      <>
        <h1>Edit profile</h1>
        <p className="empty-state">Portfolios are for contributor accounts.</p>
      </>
    );
  const profile = await getMyProfile(actor);
  return (
    <>
      <div className="page-heading">
        <h1>{profile ? "Edit your profile" : "Create your profile"}</h1>
        <p>Builders see these details when you apply to their campaigns.</p>
      </div>
      <ProfileEditor initial={profile} />
    </>
  );
}
