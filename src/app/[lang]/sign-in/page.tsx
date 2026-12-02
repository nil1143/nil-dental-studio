import type { Metadata } from "next";
import { AuthPage } from "@/components/auth/auth-page";
import { getDictionary, getLocale } from "@/i18n/dictionaries";
import { localeAlternates } from "@/i18n/locale-paths";

export async function generateMetadata(): Promise<Metadata> {
  const [locale, { auth }] = await Promise.all([getLocale(), getDictionary()]);
  return { title: auth.signIn.metaTitle, alternates: localeAlternates(locale, "/sign-in") };
}

export default function SignInPage() {
  return <AuthPage mode="signIn" />;
}
