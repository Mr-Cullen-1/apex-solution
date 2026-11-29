/** Cheap bot filter for POST /api/book-now. Not authentication and not a
 * substitute for the quota: it only stops naive form-posting bots before they
 * cost a database write, a notification or a rate-limit slot.
 *
 * Two independent signals, both client-supplied, so both are forgeable by a
 * targeted attacker and both catch the common case:
 *  - honeypot: a field real people never see or fill (hidden from assistive
 *    tech and the keyboard in the modal). Any value means a bot.
 *  - minimum time to submit: elapsed milliseconds since the modal opened. A
 *    missing, non-numeric or too-small value means a bot. A request that omits
 *    the field entirely (a script posting JSON straight to the API) is
 *    therefore treated as a bot too.
 */
export const HONEYPOT_FIELD = "website";
export const ELAPSED_FIELD = "elapsedMs";
/** Fastest plausible human submit, including browser autofill. */
export const MIN_SUBMIT_MS = 2_500;

export type SpamVerdict = { bot: false } | { bot: true; reason: "honeypot" | "too_fast" };

export function evaluateSpamSignals(body: unknown): SpamVerdict {
  const input = body && typeof body === "object" ? body as Record<string, unknown> : {};
  const honeypot = input[HONEYPOT_FIELD];
  if (honeypot !== undefined && honeypot !== null && honeypot !== "") return { bot: true, reason: "honeypot" };
  const elapsed = input[ELAPSED_FIELD];
  if (typeof elapsed !== "number" || !Number.isFinite(elapsed) || elapsed < MIN_SUBMIT_MS) return { bot: true, reason: "too_fast" };
  return { bot: false };
}
