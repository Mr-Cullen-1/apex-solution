import "server-only";
import { getSupabaseServerClient } from "@/lib/supabase/server";

export type AdminCall = {
  quo_call_id: string;
  caller_number: string | null;
  outcome: string;
  duration_seconds: number | null;
  has_voicemail: boolean | null;
  started_at: string;
};

export type AdminCallsResult = { ok: true; calls: AdminCall[] } | { ok: false; message: string };

/** Latest inbound calls stored by the Quo webhook / reconciliation. Service-role
 * read through the server client; the admin layout already requires a session. */
export async function listRecentCalls(limit = 100): Promise<AdminCallsResult> {
  try {
    const { data, error } = await getSupabaseServerClient()
      .from("quo_calls")
      .select("quo_call_id, caller_number, outcome, duration_seconds, has_voicemail, started_at")
      .order("started_at", { ascending: false })
      .limit(limit);
    if (error) return { ok: false, message: "Call history is unavailable right now. Check that Quo call tracking migrations are applied." };
    return { ok: true, calls: (data ?? []) as AdminCall[] };
  } catch {
    return { ok: false, message: "Call history is unavailable right now." };
  }
}
