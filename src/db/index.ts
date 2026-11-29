import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as auth from "./schema/auth";
import * as booking from "./schema/booking";
import * as clinic from "./schema/clinic";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set (use Neon's pooled connection string).");

// Neon over HTTP: no interactive transactions (db.batch() is atomic). Booking and fulfilment need none:
// each step is one statement, and the appointments EXCLUDE constraint prevents double booking.
export const db = drizzle({ client: neon(url), schema: { ...clinic, ...auth, ...booking }, casing: "snake_case" });
