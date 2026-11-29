/**
 * A log-safe summary of an error and its causes: class name, Stripe type and code, HTTP status and
 * database error code. Never the message, which can quote query parameters or customer data.
 * e.g. "DrizzleQueryError <- NeonDbError 23P01" or "StripePermissionError more_permissions_required 403".
 */
export function describeError(error: unknown): string {
  const links: string[] = [];
  let current: unknown = error;
  for (let depth = 0; current && typeof current === "object" && depth < 5; depth++) {
    const e = current as Record<string, unknown>;
    const fields = [e.name, e.type, e.code, e.statusCode].filter(
      (v): v is string | number => typeof v === "string" || typeof v === "number",
    );
    links.push([...new Set(fields.map(String))].join(" ") || "Error");
    current = e.cause;
  }
  return links.join(" <- ") || "unknown error";
}
