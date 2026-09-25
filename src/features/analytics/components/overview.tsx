import { CallStatCards } from "@/features/analytics/components/call-stat-cards";
import { CallsPerDayChart } from "@/features/analytics/components/calls-per-day-chart";
import { ProgressCard } from "@/features/analytics/components/progress-card";
import { CallsPerOfficer } from "@/features/analytics/components/calls-per-officer";
import { CallLogs } from "@/features/analytics/components/call-logs";
import type { CallAnalytics } from "@/features/analytics/data";

type OverviewProps = {
	/** Every figure on the page in one payload; undefined if the call failed. */
	analytics?: CallAnalytics;
};

export function Overview({ analytics }: OverviewProps) {
	return (
		// Not flex-1/min-h-0: the shell's content area is the page scroller, and the
		// charts above are fixed-height, so the table gets a definite height of its
		// own rather than trying to fill a column that grows with its content.
		<div className="flex flex-col gap-4">
			<CallStatCards stats={analytics?.stats ?? []} />
			<div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)]">
				<div className="min-h-0 lg:col-span-2 xl:col-span-1">
					<CallsPerDayChart
						points={analytics?.callsPerDay ?? []}
						total={analytics?.callsTotal ?? 0}
					/>
				</div>
				<ProgressCard weekly={analytics?.weekly} />
				<CallsPerOfficer officers={analytics?.callsPerOfficer ?? []} />
			</div>
			{/* null rather than [] when the fetch failed, so the table can tell
			    "could not load" from "no calls yet". */}
			<CallLogs logs={analytics?.logs ?? null} />
		</div>
	);
}
