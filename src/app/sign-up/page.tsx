import { AccountForm } from "../_components/account-form";
import { recruitmentReturnTo } from "../_components/recruitment/links";

export default async function SignUp({
  searchParams,
}: {
  searchParams: Promise<{ returnTo?: string | string[] }>;
}) {
  return <AccountForm register returnTo={recruitmentReturnTo((await searchParams).returnTo)} />;
}
