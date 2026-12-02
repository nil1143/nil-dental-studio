import type { Metadata } from "next";
import { AuthPage } from "@/components/auth/auth-page";
import { getDictionary, getLocale } from "@/i18n/dictionaries";
import { localeAlternates } from "@/i18n/locale-paths";

export async function generateMetadata(): Promise<Metadata> {
  const [locale, { auth }] = await Promise.all([getLocale(), getDictionary()]);
  return { title: auth.signUp.metaTitle, alternates: localeAlternates(locale, "/sign-up") };
}

export default function SignUpPage() {
  return <AuthPage mode="signUp" />;
}
