// Server only (imported by src/lib/session.ts and the /api/auth route). No `server-only` import and
// no `@/` imports: the Better Auth CLI loads this file to generate src/db/schema/auth.ts.
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { db } from "../db";
import * as authSchema from "../db/schema/auth";

// The secret comes from BETTER_AUTH_SECRET.
export const auth = betterAuth({
  appName: "Nil Dental Studio",
  // Explicit, never inferred from the request's Host. Its origin is the only one trusted for
  // cookies, CSRF/origin checks and redirects: the browser talks to /api/auth on the same site.
  baseURL: process.env.BETTER_AUTH_URL,
  trustedOrigins: [],
  // Neon HTTP has no transactions; the adapter only uses them when `transaction: true`.
  database: drizzleAdapter(db, { provider: "pg", schema: authSchema }),
  emailAndPassword: { enabled: true, autoSignIn: true },
  user: {
    additionalFields: {
      // Never settable through the API (`input: false`); only `npm run auth:promote` makes an admin.
      role: { type: ["patient", "admin"], required: true, defaultValue: "patient", input: false },
    },
  },
  // Shared across serverless instances; in-memory counters would be per instance.
  rateLimit: { storage: "database" },
  advanced: { database: { generateId: "uuid" } },
});

export type Role = "patient" | "admin";
