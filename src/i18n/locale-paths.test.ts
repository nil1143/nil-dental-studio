import assert from "node:assert/strict";
import { test } from "node:test";
import { localeAlternates, switchLocale } from "./locale-paths";

test("switchLocale swaps the prefix and keeps query and hash", () => {
  assert.equal(switchLocale("/en", "en", "pl"), "/pl");
  assert.equal(switchLocale("/en#visit", "en", "pl"), "/pl#visit");
  assert.equal(switchLocale("/pl/services/checkup", "pl", "en"), "/en/services/checkup");
  assert.equal(
    switchLocale("/en/services/checkup/book?date=2026-12-01&start=2026-12-01T09%3A00%3A00.000Z", "en", "pl"),
    "/pl/services/checkup/book?date=2026-12-01&start=2026-12-01T09%3A00%3A00.000Z",
  );
});

test("switchLocale moves a ?next= return path to the new locale", () => {
  const next = encodeURIComponent("/en/services/checkup/book?date=2026-12-01");
  assert.equal(
    switchLocale(`/en/sign-in?next=${next}`, "en", "pl"),
    `/pl/sign-in?next=${encodeURIComponent("/pl/services/checkup/book?date=2026-12-01")}`,
  );
  // A next outside the old locale is left alone (sign-in falls back to the account page).
  assert.equal(switchLocale("/en/sign-in?next=%2Fother", "en", "pl"), "/pl/sign-in?next=%2Fother");
});

test("switchLocale sends a path outside the old locale to the new home page", () => {
  assert.equal(switchLocale("/english/page", "en", "pl"), "/pl");
  assert.equal(switchLocale("/", "en", "pl"), "/pl");
});

test("localeAlternates lists every locale plus x-default", () => {
  assert.deepEqual(localeAlternates("pl", "/services"), {
    canonical: "/pl/services",
    languages: { en: "/en/services", pl: "/pl/services", "x-default": "/en/services" },
  });
  assert.equal(localeAlternates("en", "").canonical, "/en");
});
