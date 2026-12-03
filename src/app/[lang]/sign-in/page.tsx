import type { Metadata } from "next";
import { AuthPage } from "@/components/auth/auth-page";
import { getDictionary } from "@/i18n/dictionaries";

export async function generateMetadata(): Promise<Metadata> {
  const { auth } = await getDictionary();
  // A form, not content: kept out of search results like the other signed-in pages.
  return { title: auth.signIn.metaTitle, robots: { index: false } };
}

export default function SignInPage() {
  return <AuthPage mode="signIn" />;
}
