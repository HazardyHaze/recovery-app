/**
 * New Case endpoints.
 *
 * Each feature owns its own api.ts so a backend service change touches one
 * folder, and so the feature stays self-contained if it is ever split out.
 *
 * Conventions:
 *   - Wire shapes live in ./data.ts suffixed `*Request`/`*Response`
 *   - Return the parsed body, not the Response — callers shouldn't unwrap twice
 *   - Map wire casing to camelCase here, so components never see DB columns
 *   - Every endpoint is POST, including reads
 */

import { api } from "@/lib/api/client";
import { SERVICE_PATHS } from "@/lib/api/config";
import {
	DATE_RANGES,
	DEFAULT_RANGE,
	parseTimestamp,
	withinRange,
	type ListOfCasesResponse,
	type ListOfCasesRow,
	type NewCase,
} from "@/features/new-case/data";

const BASE = SERVICE_PATHS.collection;

/**
 * Unwraps a field that may arrive as a list, a bare value, or `{}`.
 *
 * An EMPTY list serialises as `{}` rather than `[]` — see CALL_REMARKS in
 * COLLECTION_API.md — so an object with no keys means "none", not "one blank
 * row". Wrapping that would render a phantom entry with every field undefined.
 */
function toArray<T>(value: T[] | T | null | undefined): T[] {
	if (value === null || value === undefined) return [];
	if (Array.isArray(value)) return value;
	if (typeof value === "object" && Object.keys(value as object).length === 0) {
		return [];
	}
	return [value];
}

/** Wire row → the shape the table renders. */
function toNewCase(row: ListOfCasesRow, index: number): NewCase {
	const assignedAt = row.ASSIGNED_DATETIME ?? "";

	return {
		// ROW_ID is unique where D_NO is not; the index only guards a payload that
		// predates it, so rows still key uniquely rather than colliding.
		id: row.ROW_ID ? String(row.ROW_ID) : `${row.D_NO}#${index}`,
		rowId: typeof row.ROW_ID === "number" ? row.ROW_ID : null,
		officerId: row.OFFICER_ID ?? "",
		officerName: row.OFFICER_NAME ?? row.OFFICER_ID ?? "",
		entity: row.ENTITY ?? "",
		accountNo: row.D_NO ?? "",
		nric: row.NRIC ?? "",
		name: row.CUST_NAME ?? "",
		// Raw "YYYY-MM" — the column header carries the meaning, and the raw value
		// sorts correctly as a string.
		agingMonth: row.AGING_MTH_START ?? "",
		// Empty string and null both mean unset — normalise so the UI tests once.
		recentCallOutcome: row.RECENT_CALL_OUTCOME || null,
		recentCallOutcomeDesc: row.RECENT_CALL_OUTCOME_DESC || null,
		reason: row.OCCPN_GROUP || null,
		acctType: row.ACCT_TYPE || null,
		assignedAt,
		// Parsed once here rather than per comparison: the default sort touches
		// every row, and re-parsing a date string in a comparator is the expensive
		// way to order a few thousand cases.
		assignedAtMs: parseTimestamp(assignedAt),
	};
}

/**
 * Every case in the collection queue — the New Case table.
 *
 * POST /service-collection/collection/query/dashboard/list-of-cases
 *
 * Takes no body and no paging parameters: it returns the full set (~3,185 rows)
 * in one response, so "latest first" and the date-range window are both applied
 * client-side. Thinner than `assign-case/list` — no phone arrays, no employer
 * block, no balance — which is why this feature's table is narrower.
 */
export async function getNewCases(
	accessToken?: string,
	/**
	 * Forwarded to fetch — the sidebar badge revalidates rather than re-reading
	 * the full set on every navigation. The page itself passes nothing, so it
	 * always renders live data.
	 */
	options?: { next?: RequestInit["next"] },
): Promise<NewCase[]> {
	const result = await api.post<ListOfCasesResponse>(
		`${BASE}/collection/query/dashboard/list-of-cases`,
		undefined,
		{ accessToken, next: options?.next },
	);

	// Accepts either shape: the paged envelope wrapping rows in ROWS, or a bare
	// array. Which one the endpoint returns has changed before, and reading the
	// wrong key silently yields an empty list rather than an error.
	const rows = Array.isArray(result)
		? (result as unknown as ListOfCasesRow[])
		: toArray(result?.ROWS);

	if (rows.length === 0) {
		console.warn(
			"list-of-cases returned no rows; payload was",
			result === null || result === undefined
				? String(result)
				: Array.isArray(result)
					? "an empty array"
					: `${typeof result} with keys [${Object.keys(result as object).join(", ")}]`,
		);
	}

	// ASSIGNED_DATETIME is what the whole page is ordered and windowed by, so a
	// payload missing it produces an empty list under every range but "All time".
	// It is also the newest field on this endpoint, so a backend that has not
	// rolled it out yet lands here — worth naming explicitly, since the symptom
	// (an empty table on a default range) looks nothing like the cause.
	// Logged rather than thrown: the rows still read fine under "All time".
	const missingStamp = rows.filter((row) => !row?.ASSIGNED_DATETIME).length;
	if (missingStamp > 0) {
		console.warn(
			`list-of-cases: ${missingStamp}/${rows.length} rows carry no ASSIGNED_DATETIME, so they fall outside every date range except "All time"; sample keys: [${Object.keys(rows[0] ?? {}).join(", ")}]`,
		);
	}

	return rows.map(toNewCase);
}

/**
 * How many cases fall in the sidebar badge's window — the default range.
 *
 * Wraps `getNewCases` rather than hitting a count endpoint: `list-of-cases`
 * offers none, and it returns the full set regardless, so there is nothing
 * cheaper to call.
 *
 * Returns null on failure rather than 0, so the badge can stay hidden instead
 * of claiming an empty queue the backend never confirmed.
 *
 * Counted against the server's clock, unlike the table's own window, which uses
 * the viewer's. Both sit in the same timezone in practice; the badge is an
 * at-a-glance figure, and the page it links to is authoritative.
 */
export async function getNewCaseCount(
	accessToken?: string,
): Promise<number | null> {
	try {
		// Revalidated rather than re-fetched per navigation: this runs in the shell
		// on every page, and the full set is ~3,185 rows. A minute stale is fine for
		// a queue marker; the page it links to always fetches live.
		const cases = await getNewCases(accessToken, { next: { revalidate: 60 } });
		const days =
			DATE_RANGES.find((option) => option.key === DEFAULT_RANGE)?.days ?? null;
		return withinRange(cases, days).length;
	} catch (error) {
		console.error("Could not load the new case count", error);
		return null;
	}
}
