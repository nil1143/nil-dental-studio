import assert from "node:assert/strict";
import { test } from "node:test";
import { describeError } from "./log-error";

test("summarises a Stripe error without its message", () => {
  const error = Object.assign(new Error("Permission denied for jan@example.com"), {
    name: "StripePermissionError",
    type: "StripePermissionError",
    code: "more_permissions_required",
    statusCode: 403,
  });
  assert.equal(describeError(error), "StripePermissionError more_permissions_required 403");
});

test("follows the cause chain to the database code", () => {
  const cause = Object.assign(new Error("conflicting key value"), { name: "NeonDbError", code: "23P01" });
  const error = Object.assign(new Error('Failed query: update ... params: secret'), { name: "DrizzleQueryError", cause });
  assert.equal(describeError(error), "DrizzleQueryError <- NeonDbError 23P01");
});

test("handles non-errors", () => {
  assert.equal(describeError("boom"), "unknown error");
  assert.equal(describeError(null), "unknown error");
});
