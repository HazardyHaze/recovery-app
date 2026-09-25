import { getServerSession } from "next-auth";
import { AppShell } from "@/components/layout/app-shell";
import { authOptions } from "@/lib/auth";
import { AccountsDashboard } from "@/features/home";
import {
	getAssignedCases,
	getAssignedTotals,
	getCaseClassificationOptions,
	getOutstandingSummary,
} from "@/features/home/api";

export default async function HomePage() {
	const session = await getServerSession(authOptions);
	const accessToken = session?.accessToken;

	// Independent calls — run them together rather than waterfalling.
	// A failure degrades that one piece instead of blanking the page.
	const [assignedTotals, outstanding, cases, classificationOptions] =
		await Promise.all([
		getAssignedTotals(accessToken).catch((error) => {
			console.error("Could not load assigned totals", error);
			return undefined;
		}),
		getOutstandingSummary(accessToken).catch((error) => {
			console.error("Could not load outstanding summary", error);
			return undefined;
		}),
		// The full set — the list paginates client-side.
		// Null rather than [] so the view can tell "failed" from "none assigned".
		getAssignedCases(accessToken).catch((error) => {
			console.error("Could not load assigned cases", error);
			return null;
		}),
		// Empty lists rather than undefined: the chips fall back to read-only
		// when there is nothing to pick.
		getCaseClassificationOptions(accessToken).catch((error) => {
			console.error("Could not load classification options", error);
			return { reasons: [], acctTypes: [] };
		}),
	]);

	return (
		<AppShell>
			<AccountsDashboard
				assignedTotals={assignedTotals}
				outstanding={outstanding}
				cases={cases}
				classificationOptions={classificationOptions}
			/>
		</AppShell>
	);
}
