import { SignInScreen, type SignInParams } from "@/components/auth/SignInScreen";

export const instant = false;

export default function Page({ searchParams }: { searchParams: Promise<SignInParams> }) {
  return <SignInScreen searchParams={searchParams} role="SUPER_ADMIN" />;
}
