import {
	getAssignedCases,
	getAssignedTotals,
	getCaseClassificationOptions,
	getOutstandingSummary,
	getTotalPromise,
} from "@/features/home/api";
import { getDashboardSummary } from "@/features/dashboard/api";

/**
 * Everything Home renders, fetched in one place so Home and Home (Temporary)
 * always load the same data.
 *
 * Lives in app/ rather than the home feature because it borrows the dashboard
 * feature's summary call, and only app/ may import across features.
 *
 * Independent calls run together rather than waterfalling, and each one
 * degrades on its own: a failure leaves its card or list empty instead of
 * blanking the page.
 */
export async function loadHomeData(accessToken?: string) {
	const [
		assignedTotals,
		outstanding,
		cases,
		classificationOptions,
		totalPaid,
		promises,
	] = await Promise.all([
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
		// The Total Paid card: TOTAL_RECOVERED, scoped by the backend to the
		// caller's own cases.
		getDashboardSummary(accessToken)
			.then((summary) =>
				typeof summary.totalRecovered === "number"
					? summary.totalRecovered
					: undefined,
			)
			.catch((error) => {
				console.error("Could not load total paid", error);
				return undefined;
			}),
		getTotalPromise(accessToken).catch((error) => {
			console.error("Could not load total promises", error);
			return undefined;
		}),
	]);

	return {
		assignedTotals,
		outstanding,
		cases,
		classificationOptions,
		totalPaid,
		promises,
	};
}
