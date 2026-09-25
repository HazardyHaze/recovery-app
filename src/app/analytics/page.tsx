import { getServerSession } from "next-auth";
import { AppShell } from "@/components/layout/app-shell";
import { authOptions } from "@/lib/auth";
import { Overview } from "@/features/analytics";
import { getCallAnalytics } from "@/features/analytics/api";

export default async function AnalyticsPage() {
	const session = await getServerSession(authOptions);

	// One endpoint feeds the page; a failure renders empty cards rather than
	// blanking the route.
	const analytics = await getCallAnalytics(session?.accessToken).catch(
		(error) => {
			console.error("Could not load call analytics", error);
			return undefined;
		},
	);

	return (
		<AppShell>
			<Overview analytics={analytics} />
		</AppShell>
	);
}
