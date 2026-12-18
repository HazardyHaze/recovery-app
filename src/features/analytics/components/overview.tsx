import { CallsPerOfficerSheet } from "@/features/analytics/components/calls-per-officer-sheet";
import { CallLogs } from "@/features/analytics/components/call-logs";
import type { CallAnalytics } from "@/features/analytics/data";

type OverviewProps = {
	/** Every figure on the page in one payload; undefined if the call failed. */
	analytics?: CallAnalytics;
};

/**
 * Call Analytics: the call log is the page. The headline figures sit in the
 * app header (see CallStatsBar, passed by the route), and Calls per Officer
 * opens in a side panel from the log's header.
 */
export function Overview({ analytics }: OverviewProps) {
	return (
		<div className="flex min-h-0 flex-1 flex-col">
			{/* null rather than [] when the fetch failed, so the table can tell
			    "could not load" from "no calls yet". */}
			<CallLogs
				logs={analytics?.logs ?? null}
				fill
				// Only the newest page is loaded up front; the date filter reaches back.
				loadsOlder
				headerAction={<CallsPerOfficerSheet data={analytics?.callsPerOfficer} />}
			/>
		</div>
	);
}
