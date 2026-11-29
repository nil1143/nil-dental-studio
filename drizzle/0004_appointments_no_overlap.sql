-- Hand-written. No two appointments that hold a slot (pending or confirmed) may overlap: inserting or
-- confirming one raises 23P01 (exclusion_violation), which the app treats as "slot just taken".
-- Ranges are half-open '[)' like availability.ts, so a visit may start the instant another ends.
-- One chair, so no equality column and no btree_gist. drizzle-kit can't express EXCLUDE and does not
-- track this constraint: reject any generated migration that drops it; build databases with db:migrate.
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_no_overlap"
  EXCLUDE USING gist (tstzrange("starts_at", "ends_at", '[)') WITH &&)
  WHERE ("status" IN ('pending', 'confirmed'));
