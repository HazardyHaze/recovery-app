import {
	getAssignedCases,
	getAssignedTotals,
	getCasePage,
	getCaseClassificationOptions,
	getOutstandingSummary,
	getTotalPromise,
} from "@/features/home/api";
import { getDashboardSummary } from "@/features/dashboard/api";
import {
	assignedFromFor,
	casePageRequest,
	DEFAULT_NEW_CASE_RANGE,
	NEW_CASE_RANGES,
	NEWEST_ASSIGNED,
	type CasePageRequest,
} from "@/features/home/data";
import type { HomeStatSources } from "@/features/home/stat-overrides";

/*
 * Data loaders for Home and Home (Temporary). They live in app/ rather than the
 * home feature because they borrow the dashboard feature's summary call, and
 * only app/ may import across features.
 *
 * Only what the list needs is waited for. The four card figures go to the page
 * still loading and fill in as each returns: before, the page waited for every
 * call, so the list sat behind the slowest card (Total Paid reads the whole
 * dashboard summary, seconds when its server cache is cold).
 *
 * Every call starts at once, and each one degrades on its own: a failure leaves
 * its card or list empty instead of blanking the page.
 */

/**
 * Starts the four stat-card calls without waiting for them; the cards fill in
 * as each returns. Shared by Home and Home (Temporary).
 */
export function startHomeStats(accessToken?: string): HomeStatSources {
	return {
		assignedTotals: getAssignedTotals(accessToken).catch((error) => {
			console.error("Could not load assigned totals", error);
			return undefined;
		}),
		outstanding: getOutstandingSummary(accessToken).catch((error) => {
			console.error("Could not load outstanding summary", error);
			return undefined;
		}),
		// The Total Paid card: TOTAL_RECOVERED, scoped by the backend to the
		// caller's own cases.
		totalPaid: getDashboardSummary(accessToken)
			.then((summary) =>
				typeof summary.totalRecovered === "number"
					? summary.totalRecovered
					: undefined,
			)
			.catch((error) => {
				console.error("Could not load total paid", error);
				return undefined;
			}),
		promises: getTotalPromise(accessToken).catch((error) => {
			console.error("Could not load total promises", error);
			return undefined;
		}),
	};
}

/** Empty lists rather than undefined: the chips fall back to read-only. */
function loadClassificationOptions(accessToken?: string) {
	return getCaseClassificationOptions(accessToken).catch((error) => {
		console.error("Could not load classification options", error);
		return { reasons: [], acctTypes: [] };
	});
}

/** Home: the whole caseload, searched and paged in the browser. */
export async function loadHomeData(accessToken?: string) {
	const stats = startHomeStats(accessToken);

	const [cases, classificationOptions] = await Promise.all([
		// Null rather than [] so the view can tell "failed" from "none assigned".
		getAssignedCases(accessToken).catch((error) => {
			console.error("Could not load assigned cases", error);
			return null;
		}),
		loadClassificationOptions(accessToken),
	]);

	return { cases, classificationOptions, stats };
}

/**
 * Home (Temporary): only the first page of cases, in the default order — the
 * rest are fetched a page at a time as the user pages, searches, filters or
 * sorts (list-of-cases/page), instead of downloading all ~3,500 up front.
 */
export async function loadHomeTempData(accessToken?: string) {
	const stats = startHomeStats(accessToken);
	const firstRequest = casePageRequest({ page: 1 });

	const [firstPage, classificationOptions] = await Promise.all([
		loadFirstPage(firstRequest, accessToken),
		loadClassificationOptions(accessToken),
	]);

	return { firstRequest, firstPage, classificationOptions, stats };
}

/**
 * New Case: the Home (Temporary) list opened on cases assigned today, newest
 * first — the same columns, filters, totals and side panel. Its window and
 * Assigned At column are its own.
 */
export async function loadNewCaseData(accessToken?: string) {
	const days = NEW_CASE_RANGES.find((option) => option.key === DEFAULT_NEW_CASE_RANGE)?.days ?? null;
	const firstRequest = casePageRequest({
		page: 1,
		sort: NEWEST_ASSIGNED,
		assignedFrom: assignedFromFor(days),
	});

	const [firstPage, classificationOptions] = await Promise.all([
		loadFirstPage(firstRequest, accessToken),
		loadClassificationOptions(accessToken),
	]);

	return { firstRequest, firstPage, classificationOptions };
}

/** Null so the view can tell "failed" from "none assigned". */
function loadFirstPage(request: CasePageRequest, accessToken?: string) {
	return getCasePage(request, accessToken).catch((error) => {
		console.error("Could not load the first page of cases", error);
		return null;
	});
}
