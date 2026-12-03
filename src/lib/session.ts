import "server-only";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import type { Locale } from "@/i18n/config";
import { auth, type Role } from "./auth";

/*
 * The only way server code reads auth. Every call reads the request, so pages render callers inside
 * <Suspense>. Deliberately uncached (no "use cache" of any kind): sign-out and role changes apply on
 * the next request. React `cache` only dedupes the lookup within one render.
 * The locale is an argument because `lang()` does not work in Server Actions or Route Handlers.
 */
const getSession = cache(async () => auth.api.getSession({ headers: await headers() }));

export type SessionUser = { id: string; name: string; email: string; role: Role };

/** Signed-in user or null. For Route Handlers, which decide their own response. */
export async function getSessionUser(): Promise<SessionUser | null> {
  const session = await getSession();
  if (!session) return null;
  const { id, name, email, role } = session.user;
  return { id, name, email, role: role as Role };
}

/** Signed-in user, or a redirect to sign-in that returns to `path` (locale-less, e.g. "/account"). */
export async function requireUser(locale: Locale, path: `/${string}`): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect(`/${locale}/sign-in?next=${encodeURIComponent(`/${locale}${path}`)}`);
  return user;
}

/**
 * Signed-in admin. Anyone else, signed out included, gets the 404 page, so the admin area is not
 * advertised (no sign-in redirect either; an admin signs in first, then opens it).
 */
export async function requireAdmin(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (user?.role !== "admin") notFound();
  return user;
}
