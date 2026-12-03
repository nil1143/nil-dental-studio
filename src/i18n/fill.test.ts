import assert from "node:assert/strict";
import { test } from "node:test";
import { fill } from "./fill";

test("replaces placeholders and leaves unknown ones as written", () => {
  assert.equal(fill("{a} and {b}", { a: 1 }), "1 and {b}");
});

const visitsPl = "{count, plural, one {# wizyta} few {# wizyty} many {# wizyt} other {# wizyty}}";

test("plural picks the locale's category and puts the count at #", () => {
  assert.equal(fill(visitsPl, { count: 1 }, "pl"), "1 wizyta");
  assert.equal(fill(visitsPl, { count: 3 }, "pl"), "3 wizyty");
  assert.equal(fill(visitsPl, { count: 5 }, "pl"), "5 wizyt");
  assert.equal(fill(visitsPl, { count: 22 }, "pl"), "22 wizyty");
  assert.equal(fill("{count, plural, one {# visit} other {# visits}}", { count: 1 }, "en"), "1 visit");
  assert.equal(fill("{count, plural, one {# visit} other {# visits}}", { count: 0 }, "en"), "0 visits");
});

test("plural falls back to other when the locale's category has no branch", () => {
  assert.equal(fill("{n, plural, other {# x}}", { n: 1 }, "en"), "1 x");
});

test("plural blocks mix with plain placeholders", () => {
  assert.equal(
    fill("{name} has {count, plural, one {# visit} other {# visits}}", { name: "Ala", count: 2 }, "en"),
    "Ala has 2 visits",
  );
});

test("a plural without a locale or without a number fails loudly", () => {
  assert.throws(() => fill("{count, plural, other {#}}", { count: 2 }));
  assert.throws(() => fill("{count, plural, other {#}}", {}, "en"));
});
