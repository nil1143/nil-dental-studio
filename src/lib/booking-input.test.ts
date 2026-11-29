import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { parseBookingInput } from "./booking-input";

const form = (fields: Record<string, unknown>) => ({ get: (name: string) => fields[name] ?? null });
const valid = { locale: "en", slug: "checkup", startsAt: "2026-12-01T09:15:00.000Z" };

describe("parseBookingInput", () => {
  test("accepts locale, slug and an ISO instant", () => {
    assert.deepEqual(parseBookingInput(form(valid)), {
      locale: "en",
      slug: "checkup",
      startsAt: new Date("2026-12-01T09:15:00.000Z"),
    });
  });

  test("ignores every other field, including a price", () => {
    const parsed = parseBookingInput(form({ ...valid, priceCents: "1", endsAt: "2030-01-01T00:00:00.000Z" }));
    assert.deepEqual(Object.keys(parsed ?? {}).sort(), ["locale", "slug", "startsAt"]);
  });

  test("rejects an unsupported or missing locale", () => {
    assert.equal(parseBookingInput(form({ ...valid, locale: "de" })), null);
    assert.equal(parseBookingInput(form({ ...valid, locale: undefined })), null);
  });

  test("rejects a malformed slug", () => {
    for (const slug of ["", "Checkup", "check up", "../admin", "-checkup", "a".repeat(101)]) {
      assert.equal(parseBookingInput(form({ ...valid, slug })), null, slug);
    }
  });

  test("rejects starts that are not canonical UTC ISO instants", () => {
    for (const startsAt of [
      "",
      "2026-12-01",
      "2026-12-01T10:15:00+01:00",
      "2026-12-01T09:15:00Z",
      "2026-02-30T09:15:00.000Z",
      "1764580500000",
    ]) {
      assert.equal(parseBookingInput(form({ ...valid, startsAt })), null, startsAt);
    }
  });

  test("rejects non-string values", () => {
    assert.equal(parseBookingInput(form({ ...valid, startsAt: new Date() })), null);
  });
});
