/**
 * Types for the New Case page.
 *
 * Holds two kinds of thing:
 *   - API shapes, suffixed `*Request` / `*Response`
 *   - view types with no suffix, which never cross the wire
 *
 * The page renders from `dashboard/list-of-cases` alone — there are no mocks.
 * That endpoint is deliberately thinner than `assign-case/list`: it carries no
 * phone arrays, no employer block, no job/grade and no balance breakdown, so
 * this feature's table is narrower than Assign Case's by design rather than by
 * omission.
 */

/**
 * Wire shape of one row from
 * /service-collection/collection/query/dashboard/list-of-cases.
 *
 * Every field beyond the identity block is optional: the payload has changed
 * shape before (see `features/home`, which reads the same endpoint), and a
 * renamed column should degrade one cell rather than blank the page.
 */
export type ListOfCasesRow = {
	/** Collector the case is assigned to. */
	OFFICER_ID: string;
	/** Collector's display name; null when collector_user has no match. */
	OFFICER_NAME?: string | null;
	ENTITY: string;
	/** Account number. Not unique — a customer can hold several. */
	D_NO: string;
	/** Customer NRIC. Named IC on assign-case/list. */
	NRIC: string;
	CUST_NAME: string;
	/** Month the debt began ageing, "YYYY-MM". */
	AGING_MTH_START: string;
	/** Empty string when the case has never been called. */
	RECENT_CALL_OUTCOME: string;
	/** Long form of the outcome code; absent on the paged payload. */
	RECENT_CALL_OUTCOME_DESC?: string | null;
	/**
	 * Why the account fell into collections, e.g. "RESIGNED".
	 *
	 * No column renders these two, but the account-detail link carries them so
	 * the classification chips are filled on arrival rather than reading "Set
	 * reason" for a case that already has one.
	 */
	OCCPN_GROUP?: string | null;
	/** How the account is failing, e.g. "STOP PAYMENT". */
	ACCT_TYPE?: string | null;
	/**
	 * When the case was assigned to its collector — "YYYY-MM-DDTHH:mm:ss", local
	 * time with no zone. This is what "latest" means on this page: a case is new
	 * because it was newly assigned, not because someone touched it.
	 *
	 * Optional: it is a recent addition to the payload, so a backend that has not
	 * rolled it out yet should leave rows undated rather than crash the page.
	 */
	ASSIGNED_DATETIME?: string | null;
	// No UPDATED_DATETIME: the endpoint still returns it, but this page reads
	// assignment time only. Add it back alongside a column that renders it.
	/** Primary key of the collection row. Optional — not every payload sends it. */
	ROW_ID?: number;
};

/**
 * Paged envelope `list-of-cases` wraps its rows in.
 *
 * The paging counters are ignored: the endpoint takes no body, so it returns
 * every case in one response and this page pages in memory.
 */
export type ListOfCasesResponse = {
	PAGE: number;
	PAGE_SIZE: number;
	TOTAL_ROWS: number;
	TOTAL_PAGES: number;
	ROWS: ListOfCasesRow[];
};

// No ListOfCasesRequest: the endpoint takes no body and no parameters. That is
// why "latest" is decided client-side — there is nothing to ask the server for.

/**
 * A case as the New Case table renders it.
 *
 * Read-only throughout: `list-of-cases` marks ROW_ID optional, so a write could
 * not reliably be addressed. Editing lives on Assign Case, which always has one.
 */
export type NewCase = {
	/** Unique row key. Falls back to account-plus-index when ROW_ID is absent. */
	id: string;
	/** Null when the payload carried no ROW_ID. */
	rowId: number | null;
	officerId: string;
	/** What the table shows for the collector: their name, else their id. */
	officerName: string;
	entity: string;
	accountNo: string;
	nric: string;
	name: string;
	/** Month the debt began ageing, raw "YYYY-MM" — sorts correctly as a string. */
	agingMonth: string;
	/** Short outcome code, e.g. "PTP". Null when never called. */
	recentCallOutcome: string | null;
	/** Long form, e.g. "Promise To Pay". Null when the payload omits it. */
	recentCallOutcomeDesc: string | null;
	/**
	 * Classification, carried for the account-detail link rather than any column.
	 * Null when unset — the chips then prompt instead of showing a value.
	 */
	reason: string | null;
	acctType: string | null;
	/**
	 * When the case was assigned — raw "YYYY-MM-DDTHH:mm:ss", kept unparsed for
	 * display and slicing. Empty when the payload carried no stamp.
	 */
	assignedAt: string;
	/**
	 * Milliseconds since epoch, or null when absent or unparseable.
	 *
	 * The sort and date-window key: both "newest first" and the range control
	 * read this, so a row without one cannot be placed in time.
	 */
	assignedAtMs: number | null;
};

/** Rows per page in the table. */
export const NEW_CASE_PAGE_SIZE = 25;

/**
 * How far back the list reaches, as the toolbar offers it.
 *
 * `days: null` means no bound. Anything else keeps cases updated within that
 * many days of now.
 */
export const DATE_RANGES = [
	{ key: "1", label: "Today", days: 1 },
	{ key: "7", label: "Last 7 days", days: 7 },
	{ key: "30", label: "Last 30 days", days: 30 },
	{ key: "90", label: "Last 90 days", days: 90 },
	{ key: "all", label: "All time", days: null },
] as const;

export type DateRangeKey = (typeof DATE_RANGES)[number]["key"];

/**
 * The range the page opens on.
 *
 * "New Case" is a queue of cases assigned today — an officer opening it wants
 * what has just landed on them, not a week's backlog. The toolbar widens it
 * when they need more.
 */
export const DEFAULT_RANGE: DateRangeKey = "1";

/**
 * Parses the API's local-time stamp to epoch milliseconds.
 *
 * The value carries no zone, and `new Date` reads a bare "YYYY-MM-DDTHH:mm:ss"
 * as local — which is what the backend means. Some endpoints separate with a
 * space, which Safari rejects, so that is normalised to a T. Returns null when
 * unparseable, which sorts the row last rather than to 1970.
 */
export function parseTimestamp(value: string): number | null {
	if (!value) return null;
	const time = new Date(value.replace(" ", "T")).getTime();
	return Number.isNaN(time) ? null : time;
}

/**
 * Keeps cases assigned within `days` of now.
 *
 * Counted from the start of the day `days - 1` days ago rather than a rolling
 * 24×N hours, so "Today" means today's calendar date and "Last 7 days" spans
 * seven dates — which is how an officer reads those labels.
 *
 * Client-only: it reads the viewer's clock, so running it during a server
 * render would bake in the server's date and mismatch on hydration.
 */
export function withinRange<T extends { assignedAtMs: number | null }>(
	rows: T[],
	days: number | null,
): T[] {
	if (days === null) return rows;

	const start = new Date();
	start.setHours(0, 0, 0, 0);
	start.setDate(start.getDate() - (days - 1));
	const cutoff = start.getTime();

	// A row with no parseable stamp cannot be placed in time; excluded rather
	// than shown, since the whole point of the control is a bounded window.
	return rows.filter(
		(row) => row.assignedAtMs !== null && row.assignedAtMs >= cutoff,
	);
}

/**
 * "2026-09-22T10:08:52" → "Today 10:08 AM", "Yesterday 4:30 PM", or
 * "22 Sep 2026" for anything older.
 *
 * Relative to the viewer's today, so this must only run on the client.
 * Returns "" for a blank or unparseable value so the caller can omit the line.
 */
export function formatTimestamp(value: string): string {
	const parsed = parseTimestamp(value);
	if (parsed === null) return "";

	const date = new Date(parsed);

	// en-MY renders "am"/"pm" lowercase; uppercased to match the rest of the UI.
	const time = date
		.toLocaleTimeString("en-MY", {
			hour: "numeric",
			minute: "2-digit",
			hour12: true,
		})
		.toUpperCase();

	// Compared by calendar day rather than elapsed hours: 11pm and 1am are
	// "Yesterday" and "Today", not both "2 hours ago".
	const startOfToday = new Date();
	startOfToday.setHours(0, 0, 0, 0);
	const startOfDate = new Date(date);
	startOfDate.setHours(0, 0, 0, 0);

	const dayDiff = Math.round(
		(startOfToday.getTime() - startOfDate.getTime()) / 86_400_000,
	);

	if (dayDiff === 0) return `Today ${time}`;
	if (dayDiff === 1) return `Yesterday ${time}`;

	return date.toLocaleDateString("en-MY", {
		day: "numeric",
		month: "short",
		year: "numeric",
	});
}

/** Initials for an avatar fallback: "AHMAD BIN ALI" → "AB". */
export function initials(name: string): string {
	return name
		.split(/\s+/)
		.filter(Boolean)
		.slice(0, 2)
		.map((part) => part[0]?.toUpperCase() ?? "")
		.join("");
}
