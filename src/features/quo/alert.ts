import "server-only";
import { sendTelegramMessage } from "@/features/booking/telegram";
import type { CallEvent } from "./model";
import type { PersistResult } from "./webhook";

const BUSINESS_TIME_ZONE = "America/New_York";

function when(iso: string): string {
  try {
    return `${new Intl.DateTimeFormat("en-US", { timeZone: BUSINESS_TIME_ZONE, dateStyle: "medium", timeStyle: "short" }).format(new Date(iso))} ET`;
  } catch { return iso; }
}

const OUTCOME_LABEL: Record<string, string> = {
  answered: "ANSWERED", missed: "MISSED", failed: "FAILED", forwarded: "FORWARDED", abandoned: "ABANDONED", ai_handled: "HANDLED BY AI", unknown: "UNKNOWN",
};

/** Only final-state webhook events produce one alert per call: `call.completed`
 * (answered or not) and `call.missed`. `call.answered` is intermediate and
 * would double-notify. Plain text, no parse_mode (caller data is untrusted). */
export function formatCallAlert(event: CallEvent): string | null {
  if (event.eventType !== "call.completed" && event.eventType !== "call.missed") return null;
  const call = event.call;
  const missed = call.outcome !== "answered";
  const lines = [
    missed ? "🔴 MISSED / UNANSWERED CALL" : "📞 INCOMING CALL",
    "",
    `Result: ${OUTCOME_LABEL[call.outcome] ?? call.outcome}`,
    `From: ${call.caller_number ?? "number withheld or unavailable"}`,
  ];
  if (!missed && call.duration_seconds != null) lines.push(`Duration: ${call.duration_seconds}s`);
  if (call.has_voicemail) lines.push("Voicemail: yes");
  lines.push(`Received: ${when(call.started_at)}`);
  lines.push("", "Source: business line. A call cannot be tied to an ad click; check the Ads call report.");
  if (missed) lines.push("Call the customer back.");
  return lines.join("\n");
}

/** Best-effort: a Telegram failure must never turn a stored call into a webhook
 * error (that would make Quo retry and duplicate the alert). Only the first
 * observation of a call (`processed`) is announced. */
export async function notifyCall(event: CallEvent, status: PersistResult, send: (text: string) => Promise<unknown> = sendTelegramMessage): Promise<void> {
  if (status !== "processed") return;
  const text = formatCallAlert(event);
  if (!text) return;
  try { await send(text); } catch { /* alert is advisory; the call is already persisted */ }
}
