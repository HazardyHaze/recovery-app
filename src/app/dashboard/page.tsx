import { getServerSession } from "next-auth";
import { AppShell } from "@/components/layout/app-shell";
import { authOptions } from "@/lib/auth";
import { Dashboard } from "@/features/dashboard";
import {
	getCallOutcomes,
	getCollectionsTrend,
	getDashboardSummary,
	getReasonBreakdown,
	getSummaryCases,
	getTopCollectors,
} from "@/features/dashboard/api";
import { getOutstandingSummary } from "@/features/home/api";

export default async function DashboardPage() {
	const session = await getServerSession(authOptions);
	const accessToken = session?.accessToken;

	// Independent calls — run them together rather than waterfalling.
	// A failure degrades that one card instead of blanking the page.
	const [
		summary,
		outstanding,
		collectorSummary,
		collectionsTrend,
		reasonBreakdown,
		topCollectors,
		callOutcomes,
	] = await Promise.all([
		getDashboardSummary(accessToken).catch((error) => {
			console.error("Could not load dashboard summary", error);
			return undefined;
		}),
		// The same call Home's Total Outstanding card uses, so the two agree.
		getOutstandingSummary(accessToken).catch((error) => {
			console.error("Could not load outstanding summary", error);
			return undefined;
		}),
		getSummaryCases(accessToken).catch((error) => {
			console.error("Could not load summary cases", error);
			return undefined;
		}),
		getCollectionsTrend(accessToken).catch((error) => {
			console.error("Could not load collections trend", error);
			return undefined;
		}),
		getReasonBreakdown(accessToken).catch((error) => {
			console.error("Could not load reason breakdown", error);
			return undefined;
		}),
		getTopCollectors(accessToken).catch((error) => {
			console.error("Could not load top collectors", error);
			return undefined;
		}),
		getCallOutcomes(accessToken).catch((error) => {
			console.error("Could not load call outcomes", error);
			return undefined;
		}),
	]);

	return (
		<AppShell>
			<Dashboard
				summary={summary}
				outstanding={outstanding}
				collectorSummary={collectorSummary}
				collectionsTrend={collectionsTrend}
				reasonBreakdown={reasonBreakdown}
				topCollectors={topCollectors}
				callOutcomes={callOutcomes}
			/>
		</AppShell>
	);
}
