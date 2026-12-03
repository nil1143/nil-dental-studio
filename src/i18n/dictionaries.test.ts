import assert from "node:assert/strict";
import { test } from "node:test";
import en from "./dictionaries/en.json";
import pl from "./dictionaries/pl.json";

/*
 * Every dictionary has exactly the same shape: the same keys, the same array lengths and the same
 * {placeholders} in each string. A key in one and not the other fails here, by path.
 */
function leaves(value: unknown, path = ""): string[] {
  if (typeof value === "string") {
    // `{name}` and the variable of a plural block, `{count, plural, …}` (its branches differ by language).
    const placeholders = [...new Set([...value.matchAll(/\{(\w+)(?:\}|, plural,)/g)].map((m) => m[1]))].sort();
    return [`${path} {${placeholders.join(",")}}`];
  }
  if (Array.isArray(value)) return value.flatMap((item, i) => leaves(item, `${path}[${i}]`));
  if (typeof value === "object" && value !== null) {
    return Object.entries(value).flatMap(([key, item]) => leaves(item, path ? `${path}.${key}` : key));
  }
  return [`${path} <${typeof value}>`];
}

const onlyIn = (a: unknown, b: unknown) => {
  const other = new Set(leaves(b));
  return leaves(a).filter((leaf) => !other.has(leaf));
};

test("pl has every key of en, with the same placeholders", () => {
  assert.deepEqual(onlyIn(en, pl), []);
});

test("pl has no key that en lacks", () => {
  assert.deepEqual(onlyIn(pl, en), []);
});

