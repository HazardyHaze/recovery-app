/**
 * Types and mock data for the collections Dashboard page.
 *
 * Holds three kinds of thing:
 *   - API shapes, suffixed `*Request` / `*Response` (added as endpoints land)
 *   - view types with no suffix (Trend, tone unions — never cross the wire)
 *   - mock arrays, deleted once api.ts serves the real thing
 *
 * The suffix is the tell: no suffix means the type is local to the UI.
 */

/** Malaysian Ringgit, e.g. "RM 3,900,227.94". */
export function formatRM(value: number): string {
	return `RM ${new Intl.NumberFormat("en-MY", {
		minimumFractionDigits: 2,
		maximumFractionDigits: 2,
	}).format(value)}`;
}

/**
 * Compact Ringgit for headline figures: "RM 16.03M", "RM 249.58K", "RM 0.00".
 *
 * Full precision is kept by `formatRM` for tables and tooltips — this is for
 * stat cards, where an exact sen figure costs width without adding meaning.
 */
export function formatCompactRM(value: number): string {
	const abs = Math.abs(value);
	if (abs >= 1_000_000) return `RM ${(value / 1_000_000).toFixed(2)}M`;
	if (abs >= 1_000) return `RM ${(value / 1_000).toFixed(2)}K`;
	return formatRM(value);
}

/**
 * Wire shape of /service-collection/collection/query/dashboard/collections-trend.
 *
 * One row per entity per month — 24 rows for 12 months across JP and KWW.
 *
 * Unlike the other read endpoints, this one *requires* `Content-Type:
 * application/json`; without it the backend answers 500 wrapping
 * `RESTEASY003065: Cannot consume content type`.
 */
export type CollectionsTrendResponse = {
	ENTITY: string;
	/** "YYYY-MM". */
	MANUAL_PAID_MONTH: string;
	MANUAL_PAID: number;
};

/**
 * Wire shape of /service-collection/collection/query/dashboard/reason-breakdown.
 *
 * A cross-tab: one row per (entity, reason group, account type) combination
 * that has cases. Absent combinations simply don't appear.
 *
 * Four entities show up in practice — JP and KWW carry almost everything, with
 * JADI and AIMD holding one case each.
 */
export type ReasonBreakdownResponse = {
	ENTITY: string;
	OCCPN_GROUP: string;
	ACCT_TYPE: string;
	TOTAL_CASES: number;
};

/** One account type within a group, counted per entity. */
export type ReasonRow = {
	/** `${group}|${type}` — unique per row, used as the React key. */
	id: string;
	group: string;
	accountType: string;
	/** Case count per entity; absent entities are omitted, not zero. */
	byEntity: Record<string, number>;
	total: number;
};

/**
 * An reason group with its account-type rows and subtotals.
 *
 * Grouped so the group name is printed once rather than repeated per type,
 * matching how the same figures read in a pivot table.
 */
export type ReasonGroup = {
	group: string;
	rows: ReasonRow[];
	/** Group subtotal per entity. */
	byEntity: Record<string, number>;
	total: number;
};

/**
 * Wire shape of /service-collection/collection/query/dashboard/top-collectors.
 *
 * Pre-sorted by `RANK`, highest collected first. `OFFICER_ID` is blank on at
 * least one row — collections not attributed to an officer.
 */
export type TopCollectorsResponse = {
	/** Null or blank for the unassigned cases' total. */
	OFFICER_ID: string | null;
	/** Collector's display name; null when collector_user has no match. */
	OFFICER_NAME?: string | null;
	TOTAL_COLLECTED: number;
	RANK: number;
};

/** One collector as the leaderboard renders them. */
export type CollectorRank = {
	/** OFFICER_ID, or "unassigned" when blank — also the React key. */
	id: string;
	/** Display name, e.g. "JP Recovery 1". */
	name: string;
	collected: number;
	rank: number;
	/**
	 * Avatar photo. The endpoint carries no image, so this is a placeholder
	 * assigned by rank — replace once officer profiles expose a real URL.
	 */
	avatar?: string;
};

/**
 * Wire shape of /service-collection/collection/query/dashboard/call-outcomes.
 *
 * `RECENT_CALL_OUTCOME` is blank (with a null description) for cases never
 * called — currently the large majority, so that slice dominates the donut.
 */
export type CallOutcomesResponse = {
	RECENT_CALL_OUTCOME: string;
	RECENT_CALL_OUTCOME_DESC: string | null;
	TOTAL_CASES: number;
};

/** One donut slice: an outcome and how many cases carry it. */
export type CallOutcomeShare = {
	/** Outcome code, or "none" for the blank — also the React key. */
	id: string;
	label: string;
	count: number;
	color: string;
};

/**
 * Wire shape of /service-collection/collection/query/dashboard/summary.
 *
 * Feeds all six KPI cards from one call. Note this returns a bare **object**,
 * not an array like the other dashboard endpoints.
 *
 * Rates are already percentages (30.6 = 30.6%), not fractions.
 */
export type DashboardSummaryResponse = {
	TOTAL_OUTSTANDING: number;
	OUTSTANDING_ACCOUNTS: number;
	/** Prior month, for the month-over-month chip. */
	TOTAL_OUTSTANDING_PREV: number;
	OUTSTANDING_ACCOUNTS_PREV: number;
	/** Percentage change, already computed by the backend. */
	TOTAL_OUTSTANDING_CHANGE_PCT: number;
	COLLECTION_RATE: number;
	COLLECTION_RATE_PREV: number;
	/** Change in percentage *points*, not a percentage change. */
	COLLECTION_RATE_CHANGE: number;
	COLLECTION_RATE_TARGET: number;
	/** "YYYY-MM" — the month COLLECTION_RATE is measured over. */
	COLLECTION_MONTH: string;
	COLLECTION_MONTH_PREV: string;
	MONTH_DUE: number;
	MONTH_RECEIVED: number;
	/** No `_PREV` counterpart yet, so this card shows no trend chip. */
	AVG_DAYS_PAST_DUE: number;
	RECOVERY_RATE: number;
	RECOVERY_RATE_PREV: number;
	/** Percentage points. */
	RECOVERY_RATE_CHANGE: number;
	TOTAL_RECOVERED: number;
	ACTIVE_CASES: number;
	NEW_CASES_THIS_WEEK: number;
	PAYMENT_PROMISE_AMOUNT: number;
	PAYMENT_PROMISE_COUNT: number;
	OVERDUE_PROMISE_COUNT: number;
	/** ISO timestamp the figures were computed. */
	AS_OF: string;
};

/** The summary, mapped for the KPI cards. */
export type DashboardSummary = {
	totalOutstanding: number;
	outstandingAccounts: number;
	totalOutstandingPrev: number;
	totalOutstandingChangePct: number;
	collectionRate: number;
	collectionRatePrev: number;
	collectionRateChange: number;
	collectionRateTarget: number;
	collectionMonth: string;
	collectionMonthPrev: string;
	monthDue: number;
	monthReceived: number;
	avgDaysPastDue: number;
	recoveryRate: number;
	recoveryRatePrev: number;
	recoveryRateChange: number;
	totalRecovered: number;
	activeCases: number;
	newCasesThisWeek: number;
	paymentPromiseAmount: number;
	paymentPromiseCount: number;
	overduePromiseCount: number;
	asOf: string;
};

export type Trend = "up" | "down" | "flat";

export type DashboardStat = {
	key: string;
	label: string;
	value: string;
	sub: string;
	deltaLabel: string;
	/** Drives the colored trend chip. */
	trend: Trend;
	/** Semantic meaning of the trend for coloring (good = green, bad = red). */
	tone: "good" | "bad" | "neutral";
	icon: "outstanding" | "rate" | "days" | "recovery" | "cases" | "promise";
};

export const dashboardStats: DashboardStat[] = [
	{
		key: "outstanding",
		// All six cards are filled from the summary endpoint. These values are
		// the fallback if that call fails — zero, never an invented figure. The
		// summary carries no period-over-period delta, so trend chips stay empty.
		label: "Total Outstanding",
		value: formatRM(0),
		sub: "Pending endpoint",
		deltaLabel: "",
		trend: "flat",
		tone: "neutral",
		icon: "outstanding",
	},
	{
		key: "collection-rate",
		label: "Collection Rate",
		// Zeroed until an endpoint provides it — a placeholder figure here would
		// read as real data. Same for the four cards below.
		value: "0%",
		sub: "Pending endpoint",
		deltaLabel: "",
		trend: "flat",
		tone: "neutral",
		icon: "rate",
	},
	{
		key: "days-past-due",
		label: "Avg. Days Past Due",
		value: "0 days",
		sub: "Pending endpoint",
		deltaLabel: "",
		trend: "flat",
		tone: "neutral",
		icon: "days",
	},
	{
		key: "recovery-rate",
		label: "Recovery Rate",
		value: "0%",
		sub: "Pending endpoint",
		deltaLabel: "",
		trend: "flat",
		tone: "neutral",
		icon: "recovery",
	},
	{
		key: "active-cases",
		label: "Active Cases",
		value: "0",
		sub: "Pending endpoint",
		deltaLabel: "",
		trend: "flat",
		tone: "neutral",
		icon: "cases",
	},
	{
		key: "payment-promise",
		label: "Payment Promise",
		value: formatRM(0),
		sub: "Pending endpoint",
		deltaLabel: "",
		trend: "flat",
		tone: "neutral",
		icon: "promise",
	},
];

/**
 * Wire shape of one row from
 * /service-collection/collection/query/dashboard/summary-cases.
 *
 * One row per collector. Besides the fixed keys, every entity that appears
 * for any collector is its own key holding that collector's case count (AIMD,
 * JADI, JP, KWW …), present on every row — 0 where they have none. Settled
 * (NA) cases are excluded from every figure.
 */
export type SummaryCasesResponse = {
	/** Blank for cases nobody is assigned to. */
	OFFICER_ID: string;
	OFFICER_NAME?: string | null;
	/** Cases across every entity. */
	TOTAL: number;
	/** Distinct D_NO — lower than TOTAL when a borrower holds several loans. */
	TOTAL_DNO: number;
	/** Arrears (SHORT) on the collector's cases that still owe; may arrive as text. */
	TOTAL_OUTSTANDING: number | string | null;
	/** Confirmed manual payments on those cases, all time; may arrive as text. */
	TOTAL_COLLECTED?: number | string | null;
} & Record<string, number | string | null | undefined>;

/** One collector's row in the Summary Cases of Collector table. */
export type CollectorSummary = {
	/** OFFICER_ID, or "unassigned" — also the React key. */
	id: string;
	/** Name, else id; "Unassigned" for the blank-id row. */
	name: string;
	/** Case count per entity code. */
	byEntity: Record<string, number>;
	cases: number;
	borrowers: number;
	outstanding: number;
	/** Confirmed manual payments on the collector's cases, all time. */
	collected: number;
};

/** The Amount Collected column's period: all time, one month, or a date range. */
export type CollectedPeriod =
	| { kind: "all" }
	| { kind: "month"; month: string }
	| { kind: "range"; from: string; to: string };

/** Response row of /dashboard/summary-cases/collected. */
export type SummaryCollectedResponse = {
	/** Blank for cases nobody is assigned to. */
	OFFICER_ID: string | null;
	TOTAL_COLLECTED: number | string | null;
};

/** "yyyy-MM-dd" bounds for a period, both inclusive; null for all time or an unfinished range. */
export function collectedPeriodBounds(period: CollectedPeriod): { from: string; to: string } | null {
	if (period.kind === "month") {
		const [year, month] = period.month.split("-").map(Number);
		if (!year || !month) return null;
		const last = new Date(year, month, 0).getDate();
		const mm = String(month).padStart(2, "0");
		return { from: `${year}-${mm}-01`, to: `${year}-${mm}-${String(last).padStart(2, "0")}` };
	}
	if (period.kind === "range") {
		if (!period.from || !period.to) return null;
		return period.from <= period.to
			? { from: period.from, to: period.to }
			: { from: period.to, to: period.from };
	}
	return null;
}

/** Summary shown in the aging chart's "Report" side panel. */
export type CollectionsPoint = {
	month: string;
	collections: number;
	target: number;
};

/**
 * One month of collections, pivoted for the chart: the combined total plus a
 * key per entity (`JP`, `KWW`, …) so each can be plotted as its own line.
 */
export type CollectionsMonth = {
	/** Axis tick, e.g. "Oct '25". */
	month: string;
	/** Same month with the year in full, e.g. "Oct 2025" — used by the tooltip. */
	monthFull: string;
	total: number;
} & Record<string, number | string>;

export type FollowUp = {
	label: string;
	date: string;
};

