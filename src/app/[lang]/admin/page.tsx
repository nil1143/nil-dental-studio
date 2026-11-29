import type { Metadata } from "next";
import { Suspense } from "react";
import { SectionHeading } from "@/components/section-heading";
import { getDictionary, getLocale } from "@/i18n/dictionaries";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { fill } from "@/i18n/fill";
import { requireAdmin } from "@/lib/session";

// No admin title: a patient who opens /admin sees the 404 page, so the tab must not name the admin area.
export const metadata: Metadata = { robots: { index: false } };

// The shell holds no admin content; everything admin renders after requireAdmin() inside <Suspense>.
export default async function AdminPage() {
  const [locale, { admin }] = await Promise.all([getLocale(), getDictionary()]);
  return (
    <div className="shell pt-10 pb-(--section-space) md:pt-16">
      <Suspense fallback={<p className="text-ink-muted">{admin.loading}</p>}>
        <AdminHome locale={locale} dict={admin} />
      </Suspense>
    </div>
  );
}

async function AdminHome({ locale, dict }: { locale: Locale; dict: Dictionary["admin"] }) {
  const user = await requireAdmin(locale, "/admin");
  return (
    <SectionHeading
      as="h1"
      id="admin-title"
      eyebrow={dict.eyebrow}
      title={dict.title}
      lead={fill(dict.lead, { name: user.name })}
    />
  );
}
