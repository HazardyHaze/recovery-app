import { DashboardStatCards } from "@/features/dashboard/components/dashboard-stat-cards";
import { CollectorSummaryTable } from "@/features/dashboard/components/collector-summary-table";
import { CollectionsTrendChart } from "@/features/dashboard/components/collections-trend-chart";
import { ReasonBreakdownTable } from "@/features/dashboard/components/reason-breakdown-table";
import { CallOutcomesChart } from "@/features/dashboard/components/call-outcomes-chart";
import { UpcomingFollowUps } from "@/features/dashboard/components/upcoming-followups";
import { TopCollectorsChart } from "@/features/dashboard/components/top-collectors-chart";
import {
	formatCompactRM,
	type CollectionsMonth,
	type ReasonGroup,
	type CollectorRank,
	type CollectorSummary,
	type CallOutcomeShare,
	type FollowUp,
	type DashboardSummary,
	type DashboardStat,
	type Trend,
} from "@/features/dashboard/data";

type DashboardProps = {
	/** Every KPI card in one payload; undefined if the call failed. */
	summary?: DashboardSummary;
	/**
	 * The Total Outstanding card's figures, from the same call as Home's card
	 * (dashboard/total-outstanding) so the two pages agree. Undefined if it
	 * failed.
	 */
	outstanding?: { total: number; caseCount: number };
	/** Summary Cases of Collector; undefined if the call failed. */
	collectorSummary?: { rows: CollectorSummary[]; entities: string[] };
	/** Monthly collections by entity; empty if the call failed. */
	collectionsTrend?: { months: CollectionsMonth[]; entities: string[] };
	/** Case counts by reason group and account type; empty if the call failed. */
	reasonBreakdown?: { groups: ReasonGroup[]; entities: string[] };
	/** Collectors ranked by amount collected; empty if the call failed. */
	topCollectors?: CollectorRank[];
	/** Case counts per recent call outcome; empty if the call failed. */
	callOutcomes?: CallOutcomeShare[];
	/** Scheduled follow-ups, soonest first; empty until an endpoint exists. */
	followUps?: FollowUp[];
};

export function Dashboard({
	summary,
	outstanding,
	collectorSummary,
	collectionsTrend,
	reasonBreakdown,
	topCollectors,
	callOutcomes,
	followUps,
}: DashboardProps) {
	// All six cards come from one summary call; if it fails they keep their
	// zeroed placeholders rather than showing invented figures.
	const statOverrides: Record<
		string,
		{
			value: string;
			sub?: string;
			deltaLabel?: string;
			trend?: Trend;
			tone?: DashboardStat["tone"];
		}
	> = {};
	// Total Outstanding comes from Home's call, not the summary, so both pages
	// show one figure. No month-over-month chip: the summary's change is
	// measured against its own total, which this card no longer shows, so the
	// chip would describe a different number than the one beside it.
	if (outstanding) {
		statOverrides.outstanding = {
			value: formatCompactRM(outstanding.total),
			sub: `${outstanding.caseCount.toLocaleString()} accounts`,
			deltaLabel: "",
		};
	}
	if (summary) {
		// COLLECTION_RATE is MONTH_RECEIVED / MONTH_DUE — verified against three
		// payloads, differing only by the backend's rounding. Computing it here
		// keeps the headline and the bar from disagreeing by a rounding step.
		const collectionShare = summary.monthDue
			? summary.monthReceived / summary.monthDue
			: undefined;
		// `_CHANGE` fields are percentage *points* (30.3% → 30.6% is +0.3), shown
		// as "%" by preference — strictly that reads as a relative change, but
		// the plainer label was chosen over the accurate "pp".
		const rateFlat = summary.collectionRateChange === 0;
		statOverrides["collection-rate"] = {
			value: `${(collectionShare !== undefined ? collectionShare * 100 : summary.collectionRate).toFixed(1)}%`,
			sub: `Target: ${summary.collectionRateTarget}%`,
			deltaLabel: rateFlat
				? "Same as last month"
				: `${Math.abs(summary.collectionRateChange).toFixed(1)}% from last month`,
			trend: rateFlat ? "flat" : summary.collectionRateChange > 0 ? "up" : "down",
			tone: rateFlat ? "neutral" : summary.collectionRateChange > 0 ? "good" : "bad",
		};
		// No AVG_DAYS_PAST_DUE_PREV in the payload, so this card has no chip.
		statOverrides["days-past-due"] = {
			value: `${summary.avgDaysPastDue.toLocaleString()} days`,
			sub: "Average across active cases",
		};
		const recoveryFlat = summary.recoveryRateChange === 0;
		statOverrides["recovery-rate"] = {
			value: `${summary.recoveryRate.toFixed(1)}%`,
			sub: `${formatCompactRM(summary.totalRecovered)} recovered`,
			deltaLabel: recoveryFlat
				? "Same as last month"
				: `${Math.abs(summary.recoveryRateChange).toFixed(1)}% from last month`,
			trend: recoveryFlat
				? "flat"
				: summary.recoveryRateChange > 0
					? "up"
					: "down",
			tone: recoveryFlat
				? "neutral"
				: summary.recoveryRateChange > 0
					? "good"
					: "bad",
		};
		statOverrides["active-cases"] = {
			value: summary.activeCases.toLocaleString(),
			sub: `of ${summary.outstandingAccounts.toLocaleString()} accounts`,
			deltaLabel: summary.newCasesThisWeek
				? `${summary.newCasesThisWeek.toLocaleString()} new this week`
				: "None added this week",
			trend: summary.newCasesThisWeek ? "up" : "flat",
			tone: "neutral",
		};
		statOverrides["payment-promise"] = {
			value: formatCompactRM(summary.paymentPromiseAmount),
			sub: `${summary.paymentPromiseCount.toLocaleString()} promises`,
			// Overdue promises are the risk signal here, not a period comparison.
			deltaLabel: summary.overduePromiseCount
				? `${summary.overduePromiseCount.toLocaleString()} overdue`
				: "None overdue",
			trend: summary.overduePromiseCount ? "down" : "flat",
			tone: summary.overduePromiseCount ? "bad" : "good",
		};
	}

	return (
		<div className="flex flex-col gap-4">
			<DashboardStatCards overrides={statOverrides} />
			{/* Full width: the collector summary is the table read most. */}
			<CollectorSummaryTable
				rows={collectorSummary?.rows}
				entities={collectorSummary?.entities}
			/>
			<div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
				<ReasonBreakdownTable
					groups={reasonBreakdown?.groups}
					entities={reasonBreakdown?.entities}
				/>
				<CollectionsTrendChart
					months={collectionsTrend?.months}
					entities={collectionsTrend?.entities}
				/>
			</div>
			<div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
				<CallOutcomesChart outcomes={callOutcomes} />
				<UpcomingFollowUps followUps={followUps} />
				<TopCollectorsChart collectors={topCollectors} />
			</div>
		</div>
	);
}
