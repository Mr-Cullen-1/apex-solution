import type { Metadata } from "next";
import { AdminPageHeader } from "@/components/admin/ui/page-header";
import { listRecentCalls } from "@/features/quo/admin-calls";

export const metadata: Metadata = { title: "Calls" };

export const dynamic = "force-dynamic";
export const revalidate = 0;

const TIME_ZONE = "America/New_York";

function formatTime(iso: string): string {
  try {
    return `${new Intl.DateTimeFormat("en-US", { timeZone: TIME_ZONE, dateStyle: "medium", timeStyle: "short" }).format(new Date(iso))} ET`;
  } catch { return iso; }
}

const OUTCOME: Record<string, string> = { answered: "Answered", missed: "Missed", failed: "Failed", forwarded: "Forwarded", abandoned: "Abandoned", ai_handled: "Handled by AI", unknown: "Unknown" };

export default async function AdminCallsPage() {
  const result = await listRecentCalls();
  return (
    <div className="flex flex-col gap-6">
      <AdminPageHeader
        eyebrow="Operations"
        title="Calls"
        description="Inbound calls to the business line recorded by Quo. A call is not a qualified lead, and it cannot be tied to an ad click."
      />
      {!result.ok ? (
        <div className="rounded-panel border border-steel bg-surface p-8 text-center text-sm font-medium text-ink">{result.message}</div>
      ) : result.calls.length === 0 ? (
        <div className="rounded-panel border border-steel bg-surface p-8 text-center text-sm font-medium text-ink">No calls recorded yet.</div>
      ) : (
        <div className="overflow-x-auto rounded-panel border border-steel bg-surface">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Recent inbound calls</caption>
            <thead className="border-b border-steel text-slate">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">Received</th>
                <th scope="col" className="px-4 py-3 font-medium">From</th>
                <th scope="col" className="px-4 py-3 font-medium">Result</th>
                <th scope="col" className="px-4 py-3 font-medium">Duration</th>
                <th scope="col" className="px-4 py-3 font-medium">Voicemail</th>
              </tr>
            </thead>
            <tbody>
              {result.calls.map(call => (
                <tr key={call.quo_call_id} className="border-b border-steel/60 last:border-0 text-ink">
                  <td className="px-4 py-3">{formatTime(call.started_at)}</td>
                  <td className="px-4 py-3">{call.caller_number ?? "Withheld / unavailable"}</td>
                  <td className="px-4 py-3">{OUTCOME[call.outcome] ?? call.outcome}</td>
                  <td className="px-4 py-3">{call.duration_seconds != null && call.outcome === "answered" ? `${call.duration_seconds}s` : "—"}</td>
                  <td className="px-4 py-3">{call.has_voicemail ? "Yes" : call.has_voicemail === false ? "No" : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
