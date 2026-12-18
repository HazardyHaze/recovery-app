import { getSession } from "@/lib/session";
import { HeaderSlot } from "@/components/layout/header-slot";
import { CallStatsBar, Overview } from "@/features/analytics";
import { getCallAnalytics } from "@/features/analytics/api";

export default async function AnalyticsPage() {
	const session = await getSession();

	// One endpoint feeds the page; a failure renders an empty header and log
	// rather than blanking the route.
	const analytics = await getCallAnalytics(session?.accessToken).catch(
		(error) => {
			console.error("Could not load call analytics", error);
			return undefined;
		},
	);

	return (
		<>
			{/* The headline figures go in the header, beside the title, so the call
			    log has the page to itself. */}
			<HeaderSlot>
				<CallStatsBar stats={analytics?.stats ?? []} />
			</HeaderSlot>
			<Overview analytics={analytics} />
		</>
	);
}
