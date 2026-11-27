import { AccountForm } from "../_components/account-form";
import { recruitmentReturnTo } from "../_components/recruitment/links";

export default async function SignIn({
  searchParams,
}: {
  searchParams: Promise<{ returnTo?: string | string[] }>;
}) {
  return <AccountForm returnTo={recruitmentReturnTo((await searchParams).returnTo)} />;
}
