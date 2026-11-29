import "server-only";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import { isResendConfigured, sendConfirmationEmail } from "./email";
import { formatAttributionSummary } from "./attribution";
import { resolveSourceLabel } from "./model";
import { createServiceRequest, markEmailFailed, markEmailSent, markTelegramFailed, markTelegramSent } from "./repository";
import { formatLeadMessage, isTelegramConfigured, sendTelegramMessage } from "./telegram";
import type { BookNowPayload, ServiceRequestRow, SubmissionResult } from "./types";

const NOT_CONFIGURED_MESSAGE =
  "Online submission is unavailable right now. Apex has not received this request. Please call us directly to reach the team right away.";
const SUBMISSION_FAILED_MESSAGE = "We couldn't confirm whether your request arrived. Please call Apex before trying again so we can avoid a duplicate request.";

async function deliverTelegram(row: ServiceRequestRow): Promise<void> {
  if (!isTelegramConfigured()) {
    console.warn("[book_now_telegram_not_configured] TELEGRAM_BOT_TOKEN/TELEGRAM_CHAT_ID not set — lead stored, no notification sent.", row.id);
    await markTelegramFailed(row.id, "Telegram not configured");
    return;
  }

  const text = formatLeadMessage({
    requestId: row.id,
    requestCode: row.request_code,
    sourceLabel: resolveSourceLabel(row.source),
    attributionLine: formatAttributionSummary(row.attribution),
    fullName: row.full_name,
    phone: row.phone,
    email: row.email,
    zipCode: row.zip_code,
    categoryLabel: row.category_label,
    serviceLabel: row.service_label,
    issue: row.issue,
    message: row.message,
    smsConsent: row.sms_consent,
    createdAt: row.created_at,
  });

  const delivery = await sendTelegramMessage(text);
  if (delivery.status === "sent") {
    await markTelegramSent(row.id, delivery.messageId);
  } else if (delivery.status === "failed") {
    console.error("[book_now_telegram_delivery_failed]", row.id);
    await markTelegramFailed(row.id, delivery.error);
  }
}

/** No-op when the customer left email blank — `email_status` is already
 * "not_requested" from the insert, and Resend is never called. */
async function deliverConfirmationEmail(row: ServiceRequestRow): Promise<void> {
  if (!row.email) return;

  if (!isResendConfigured()) {
    console.warn("[book_now_resend_not_configured] RESEND_API_KEY/RESEND_FROM_EMAIL not set — lead stored, no confirmation email sent.", row.id);
    await markEmailFailed(row.id, "Resend not configured");
    return;
  }

  const delivery = await sendConfirmationEmail({
    requestId: row.id,
    fullName: row.full_name,
    email: row.email,
    categoryLabel: row.category_label,
    serviceLabel: row.service_label,
    issue: row.issue,
    zipCode: row.zip_code,
    message: row.message,
  });

  if (delivery.status === "sent") {
    await markEmailSent(row.id, delivery.messageId);
  } else if (delivery.status === "failed") {
    console.error("[book_now_email_delivery_failed]", row.id);
    await markEmailFailed(row.id, delivery.error);
  }
}

/** Orchestrates the full flow: validated payload -> Supabase insert (source
 * of truth) -> two independent, best-effort operational deliveries ->
 * status updates. Telegram and email never gate each other — each records
 * its own outcome on its own columns, and neither's success or failure ever
 * changes the response already decided by the successful DB insert (see
 * docs/BOOK_NOW_ARCHITECTURE.md).
 *
 * Await both settled outcomes: unexpected provider or status-write exceptions
 * must not turn a persisted lead into an apparent submission failure.
 * This still runs on a serverless function that may freeze
 * once a response is sent — so both are awaited here before responding,
 * rather than left to finish in the background unawaited. */
export async function submitBookNowRequest(payload: BookNowPayload, options: { source?: string } = {}): Promise<SubmissionResult> {
  if (!isSupabaseConfigured()) return { ok: false, status: "not_configured", message: NOT_CONFIGURED_MESSAGE };

  let created: Awaited<ReturnType<typeof createServiceRequest>>;
  try {
    created = await createServiceRequest(payload, options);
  } catch {
    console.error("[book_now_persistence_outcome_unknown]");
    return { ok: false, status: "error", message: "We couldn't confirm whether your request arrived. Please call Apex before trying again so we can avoid a duplicate request." };
  }
  if (!created.ok) return { ok: false, status: "error", message: SUBMISSION_FAILED_MESSAGE };

  const { row } = created;
  // A replayed idempotency key returns the original request. Never notify a
  // channel that already has a recorded outcome, but do finish any channel still
  // "pending": the first attempt may have stored the lead and then died before
  // delivering, and the replay is the only chance to notify the team.
  const sendTelegram = !created.duplicate || row.telegram_status === "pending";
  const sendEmail = !created.duplicate || row.email_status === "pending";
  const deliveries = await Promise.allSettled([
    sendTelegram ? deliverTelegram(row) : Promise.resolve(),
    sendEmail ? deliverConfirmationEmail(row) : Promise.resolve(),
  ]);
  deliveries.forEach((delivery, index) => {
    if (delivery.status === "rejected") {
      // No raw exception: providers/DB transports can echo customer data.
      // Do not resend here: delivery may have succeeded before status storage failed.
      console.error("[book_now_notification_outcome_unknown]", row.id, index === 0 ? "telegram" : "email");
    }
  });

  // Neither delivery channel's outcome is ever surfaced to the customer
  // here — the lead is already safely stored, so the response is the same
  // regardless of Telegram/email success or failure.
  return { ok: true, status: "received", requestId: row.id };
}

/** Same canonical creation + delivery pipeline as submitBookNowRequest
 * above, but returns the full stored row (request_code, customer_id, ...)
 * instead of the public API's narrow { requestId } contract — for
 * server-side/internal callers only (e.g. Admin Create Request, which needs
 * the request_code for its own success message and the customer_id to
 * attach an internal note). Never call this from a route that serializes
 * its result straight back to the browser -- ServiceRequestRow includes
 * internal delivery-tracking fields that must never reach an untrusted
 * client. */
export async function submitAdminServiceRequest(
  payload: BookNowPayload,
  options: { source?: string } = {},
): Promise<{ ok: true; row: ServiceRequestRow } | { ok: false; message: string }> {
  if (!isSupabaseConfigured()) return { ok: false, message: NOT_CONFIGURED_MESSAGE };

  let created: Awaited<ReturnType<typeof createServiceRequest>>;
  try {
    created = await createServiceRequest(payload, options);
  } catch {
    console.error("[admin_request_persistence_outcome_unknown]");
    return { ok: false, message: SUBMISSION_FAILED_MESSAGE };
  }
  if (!created.ok) return { ok: false, message: SUBMISSION_FAILED_MESSAGE };

  // allSettled, same as the public path: the lead is already stored, so a
  // notification or status-write exception must not surface as a failure.
  const { row } = created;
  const deliveries = await Promise.allSettled([deliverTelegram(row), deliverConfirmationEmail(row)]);
  deliveries.forEach((delivery, index) => {
    if (delivery.status === "rejected") console.error("[admin_request_notification_outcome_unknown]", row.id, index === 0 ? "telegram" : "email");
  });
  return { ok: true, row };
}
