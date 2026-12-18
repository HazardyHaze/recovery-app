/**
 * Dashboard endpoints.
 *
 * Each feature owns its own api.ts so a backend service change touches one
 * folder, and so the feature stays self-contained if it is ever split out.
 *
 * Conventions:
 *   - Wire shapes live in ./data.ts suffixed `*Request`/`*Response`
 *   - Return the parsed body, not the Response — callers shouldn't unwrap twice
 *   - Map wire casing to camelCase here, so components never see DB columns
 *   - Reads are POST with no body; the backend answers 405 to a GET
 */

import { api } from "@/lib/api/client";
import { SERVICE_PATHS } from "@/lib/api/config";
import type {
	CollectionsMonth,
	CollectionsTrendResponse,
	ReasonBreakdownResponse,
	ReasonGroup,
	ReasonRow,
	CallOutcomeShare,
	CallOutcomesResponse,
	CollectorRank,
	CollectorSummary,
	DashboardSummary,
	DashboardSummaryResponse,
	SummaryCasesResponse,
	SummaryCollectedResponse,
	TopCollectorsResponse,
} from "@/features/dashboard/data";

const BASE = SERVICE_PATHS.collection;

/**
 * Every KPI card in one call — the six stat cards across the top.
 *
 * POST /service-collection/collection/query/dashboard/summary
 *
 * Returns a bare object rather than an array, unlike the other dashboard
 * endpoints. Rates arrive as percentages (30.6 = 30.6%), not fractions.
 */
export async function getDashboardSummary(
	accessToken?: string,
): Promise<DashboardSummary> {
	const row = await api.post<DashboardSummaryResponse>(
		`${BASE}/collection/query/dashboard/summary`,
		undefined,
		{ accessToken },
	);

	// A renamed column would otherwise surface as NaN across every card rather
	// than as an error anyone can act on.
	if (typeof row?.TOTAL_OUTSTANDING !== "number") {
		throw new Error(
			`summary returned no TOTAL_OUTSTANDING; got keys: ${Object.keys(row ?? {}).join(", ")}`,
		);
	}

	return {
		totalOutstanding: row.TOTAL_OUTSTANDING,
		outstandingAccounts: row.OUTSTANDING_ACCOUNTS,
		totalOutstandingPrev: row.TOTAL_OUTSTANDING_PREV,
		totalOutstandingChangePct: row.TOTAL_OUTSTANDING_CHANGE_PCT,
		collectionRate: row.COLLECTION_RATE,
		collectionRatePrev: row.COLLECTION_RATE_PREV,
		collectionRateChange: row.COLLECTION_RATE_CHANGE,
		collectionRateTarget: row.COLLECTION_RATE_TARGET,
		collectionMonth: row.COLLECTION_MONTH,
		collectionMonthPrev: row.COLLECTION_MONTH_PREV,
		monthDue: row.MONTH_DUE,
		monthReceived: row.MONTH_RECEIVED,
		avgDaysPastDue: row.AVG_DAYS_PAST_DUE,
		recoveryRate: row.RECOVERY_RATE,
		recoveryRatePrev: row.RECOVERY_RATE_PREV,
		recoveryRateChange: row.RECOVERY_RATE_CHANGE,
		totalRecovered: row.TOTAL_RECOVERED,
		activeCases: row.ACTIVE_CASES,
		newCasesThisWeek: row.NEW_CASES_THIS_WEEK,
		paymentPromiseAmount: row.PAYMENT_PROMISE_AMOUNT,
		paymentPromiseCount: row.PAYMENT_PROMISE_COUNT,
		overduePromiseCount: row.OVERDUE_PROMISE_COUNT,
		asOf: row.AS_OF,
	};
}

/** The keys on a summary-cases row that aren't an entity's case count. */
const SUMMARY_FIXED_KEYS = new Set([
	"OFFICER_ID",
	"OFFICER_NAME",
	"TOTAL",
	"TOTAL_DNO",
	"TOTAL_OUTSTANDING",
	"TOTAL_COLLECTED",
]);

/** A count or amount the backend may send as a number or numeric text. */
function toNumber(value: unknown): number {
	const parsed = typeof value === "number" ? value : Number(value);
	return Number.isFinite(parsed) ? parsed : 0;
}

/**
 * Cases, borrowers and arrears per collector, with the case count split by
 * entity — the Summary Cases of Collector table.
 *
 * POST /service-collection/collection/query/dashboard/summary-cases
 *
 * Scoped by the backend: an admin gets every collector, a collector their own
 * row. Entities are whatever keys the rows carry beyond the fixed ones, so a
 * new entity becomes a column with no code change.
 */
export async function getSummaryCases(
	accessToken?: string,
): Promise<{ rows: CollectorSummary[]; entities: string[] }> {
	const result = await api.post<SummaryCasesResponse[]>(
		`${BASE}/collection/query/dashboard/summary-cases`,
		undefined,
		{ accessToken },
	);
	const list = Array.isArray(result) ? result : [];

	// Union across rows in the order the backend sends them (it sorts by entity).
	const entities: string[] = [];
	for (const row of list) {
		for (const key of Object.keys(row)) {
			if (!SUMMARY_FIXED_KEYS.has(key) && !entities.includes(key)) {
				entities.push(key);
			}
		}
	}

	const rows = list.map((row) => {
		const officerId = (row.OFFICER_ID ?? "").trim();
		return {
			id: officerId || "unassigned",
			name: officerId ? (row.OFFICER_NAME ?? officerId) : "Unassigned",
			byEntity: Object.fromEntries(
				entities.map((entity) => [entity, toNumber(row[entity])]),
			),
			cases: toNumber(row.TOTAL),
			borrowers: toNumber(row.TOTAL_DNO),
			outstanding: toNumber(row.TOTAL_OUTSTANDING),
			collected: toNumber(row.TOTAL_COLLECTED),
		};
	});

	return { rows, entities };
}

/**
 * Amount Collected per collector for a date range — the summary table's date
 * filter. Keyed like the summary rows: OFFICER_ID, or "unassigned".
 *
 * POST /service-collection/collection/query/dashboard/summary-cases/collected
 *   { from: "yyyy-MM-dd", to: "yyyy-MM-dd" }   (both inclusive)
 *
 * Only that one figure is re-queried; the counts and arrears don't depend on
 * the range.
 */
export async function getSummaryCollected(
	from: string,
	to: string,
	accessToken?: string,
): Promise<Record<string, number>> {
	const rows = await api.post<SummaryCollectedResponse[]>(
		`${BASE}/collection/query/dashboard/summary-cases/collected`,
		{ from, to },
		{ accessToken },
	);
	if (!Array.isArray(rows)) throw new Error("summary-cases/collected returned no rows");

	const collected: Record<string, number> = {};
	for (const row of rows) {
		const id = (row.OFFICER_ID ?? "").trim() || "unassigned";
		collected[id] = (collected[id] ?? 0) + toNumber(row.TOTAL_COLLECTED);
	}
	return collected;
}

/**
 * Slice colours for recorded outcomes — CVD-safe blues and teals, avoiding the
 * red/green/amber that carry meaning elsewhere on the dashboard.
 */
const OUTCOME_COLORS = [
	"#1c4d8d",
	"#2f6fb0",
	"#4f8fd0",
	"#0e7490",
	"#2dd4bf",
	"#6366f1",
	"#818cf8",
];

/** Cases never called get a muted grey rather than a palette colour. */
const NO_OUTCOME_COLOR = "var(--muted-foreground)";

/**
 * Case counts per recent call outcome — the donut card.
 *
 * POST /service-collection/collection/query/dashboard/call-outcomes
 *
 * The blank outcome (never called) is kept as its own slice: it is the bulk of
 * the book, and dropping it would make the donut's centre total disagree with
 * the case count everywhere else on the dashboard.
 */
export async function getCallOutcomes(
	accessToken?: string,
): Promise<CallOutcomeShare[]> {
	const rows = await api.post<CallOutcomesResponse[]>(
		`${BASE}/collection/query/dashboard/call-outcomes`,
		undefined,
		{ accessToken },
	);

	// Summed by code rather than mapped one-to-one: the endpoint can return
	// several rows sharing an outcome — notably more than one blank — which as
	// separate slices duplicated the React key and split what is really one
	// "never called" share across the donut.
	const totals = new Map<string, { label: string; count: number }>();

	for (const row of rows) {
		if (typeof row.TOTAL_CASES !== "number") {
			throw new Error(
				`call-outcomes returned no TOTAL_CASES; got keys: ${Object.keys(row).join(", ")}`,
			);
		}

		const code = row.RECENT_CALL_OUTCOME?.trim() ?? "";
		const id = code || "none";
		const existing = totals.get(id);

		totals.set(id, {
			// Prefer the description; fall back to the bare code.
			label:
				existing?.label ??
				(code
					? row.RECENT_CALL_OUTCOME_DESC?.trim() || code
					: "Not yet called"),
			count: (existing?.count ?? 0) + row.TOTAL_CASES,
		});
	}

	let colorIndex = 0;
	return [...totals.entries()]
		.map(([id, { label, count }]) => ({
			id,
			label,
			count,
			color:
				id === "none"
					? NO_OUTCOME_COLOR
					: OUTCOME_COLORS[colorIndex++ % OUTCOME_COLORS.length],
		}))
		// Largest first so the donut reads clockwise by share.
		.sort((a, b) => b.count - a.count);
}

/**
 * Placeholder avatars, assigned by rank so a collector keeps the same face
 * between loads. The endpoint carries no image URL.
 */
const AVATAR_CDN = "https://cdn.shadcnstudio.com/ss-assets/avatar";
const AVATARS = [3, 6, 5, 16, 1, 8, 12, 2, 4, 7, 9, 10].map(
	(n) => `${AVATAR_CDN}/avatar-${n}.png`,
);

/**
 * Fallback display name when a row has no OFFICER_NAME:
 * "jp_recovery_1" → "JP Recovery 1"; blank ids become "Unassigned".
 */
function officerName(officerId: string | null): string {
	const trimmed = (officerId ?? "").trim();
	if (!trimmed) return "Unassigned";

	return trimmed
		.split(/[_\s]+/)
		.map((part) =>
			// "jp" → "JP", "sm" → "SM": short segments are initialisms, not words.
			part.length <= 2
				? part.toUpperCase()
				: part.charAt(0).toUpperCase() + part.slice(1),
		)
		.join(" ");
}

/**
 * Collectors ranked by amount collected — the leaderboard card.
 *
 * POST /service-collection/collection/query/dashboard/top-collectors
 *
 * Already sorted by RANK, so the order is preserved rather than re-derived.
 * One row has a blank OFFICER_ID; it is kept as "Unassigned" so the card's
 * total still matches the endpoint.
 */
export async function getTopCollectors(
	accessToken?: string,
): Promise<CollectorRank[]> {
	const rows = await api.post<TopCollectorsResponse[]>(
		`${BASE}/collection/query/dashboard/top-collectors`,
		undefined,
		{ accessToken },
	);

	return rows.map((row, index) => {
		if (typeof row.TOTAL_COLLECTED !== "number") {
			throw new Error(
				`top-collectors returned no TOTAL_COLLECTED; got keys: ${Object.keys(row).join(", ")}`,
			);
		}
		return {
			// Blank ids would collide as React keys; fall back to the rank.
			// OFFICER_ID is null on the unassigned cases' row, not just blank.
			id: (row.OFFICER_ID ?? "").trim() || `unassigned-${row.RANK ?? index}`,
			name: row.OFFICER_NAME ?? officerName(row.OFFICER_ID),
			collected: row.TOTAL_COLLECTED,
			rank: row.RANK ?? index + 1,
			avatar: AVATARS[index % AVATARS.length],
		};
	});
}

/**
 * Case counts by reason group and account type, split by entity.
 *
 * POST /service-collection/collection/query/dashboard/reason-breakdown
 *
 * The response is already a cross-tab — one row per (entity, group, type) that
 * has cases. This collapses entity into a per-row map, so each group/type pair
 * becomes a single table row with a column per entity.
 *
 * Entity columns come from the data rather than a fixed list, so a new lending
 * entity appears without a code change.
 */
export async function getReasonBreakdown(
	accessToken?: string,
): Promise<{ groups: ReasonGroup[]; entities: string[] }> {
	const raw = await api.post<ReasonBreakdownResponse[]>(
		`${BASE}/collection/query/dashboard/reason-breakdown`,
		undefined,
		{ accessToken },
	);

	const rows = new Map<string, ReasonRow>();
	const entityTotals = new Map<string, number>();

	for (const row of raw) {
		if (typeof row.TOTAL_CASES !== "number") {
			throw new Error(
				`reason-breakdown returned no TOTAL_CASES; got keys: ${Object.keys(row).join(", ")}`,
			);
		}

		entityTotals.set(
			row.ENTITY,
			(entityTotals.get(row.ENTITY) ?? 0) + row.TOTAL_CASES,
		);

		// Both columns come back blank for cases with nothing recorded yet. They
		// are real counts, so they get a label rather than being dropped —
		// otherwise the table's total would disagree with the case count.
		const group = row.OCCPN_GROUP?.trim() || "Not categorised";
		const accountType = row.ACCT_TYPE?.trim() || "Not recorded";

		const id = `${group}|${accountType}`;
		const existing = rows.get(id);
		if (existing) {
			existing.byEntity[row.ENTITY] =
				(existing.byEntity[row.ENTITY] ?? 0) + row.TOTAL_CASES;
			existing.total += row.TOTAL_CASES;
		} else {
			rows.set(id, {
				id,
				group,
				accountType,
				byEntity: { [row.ENTITY]: row.TOTAL_CASES },
				total: row.TOTAL_CASES,
			});
		}
	}

	// Biggest book first, so JP and KWW lead and one-case entities trail.
	const entities = [...entityTotals.entries()]
		.sort((a, b) => b[1] - a[1])
		.map(([entity]) => entity);

	// Collapse into groups, accumulating each group's subtotals as we go.
	const groups = new Map<string, ReasonGroup>();
	for (const row of rows.values()) {
		const group =
			groups.get(row.group) ??
			(() => {
				const created: ReasonGroup = {
					group: row.group,
					rows: [],
					byEntity: {},
					total: 0,
				};
				groups.set(row.group, created);
				return created;
			})();

		group.rows.push(row);
		group.total += row.total;
		for (const [entity, count] of Object.entries(row.byEntity)) {
			group.byEntity[entity] = (group.byEntity[entity] ?? 0) + count;
		}
	}

	return { groups: [...groups.values()], entities };
}

/**
 * "2025-10" → "Oct '25" for the axis. The two-digit year keeps every tick
 * dated without the width of a full year on all twelve labels.
 */
function monthLabel(value: string): string {
	const match = /^(\d{4})-(\d{2})$/.exec(value);
	if (!match) return value;

	const [, year, month] = match;
	const date = new Date(Number(year), Number(month) - 1);
	const short = date.toLocaleDateString("en-MY", { month: "short" });
	return `${short} '${year.slice(2)}`;
}

/** "2025-10" → "Oct 2025" — the tooltip shows the year in full. */
function monthLabelFull(value: string): string {
	const match = /^(\d{4})-(\d{2})$/.exec(value);
	if (!match) return value;

	const [, year, month] = match;
	const date = new Date(Number(year), Number(month) - 1);
	return date.toLocaleDateString("en-MY", { month: "short", year: "numeric" });
}

/**
 * Monthly collections, split by lending entity — the trend chart.
 *
 * POST /service-collection/collection/query/dashboard/collections-trend
 *
 * Returns one row per entity per month; this pivots them into one point per
 * month carrying the combined total plus a key per entity.
 *
 * Note the explicit Content-Type: this endpoint rejects a bodyless POST that
 * omits it, unlike every other read endpoint here.
 */
export async function getCollectionsTrend(
	accessToken?: string,
): Promise<{ months: CollectionsMonth[]; entities: string[] }> {
	const rows = await api.post<CollectionsTrendResponse[]>(
		`${BASE}/collection/query/dashboard/collections-trend`,
		undefined,
		{ accessToken, headers: { "Content-Type": "application/json" } },
	);

	const byMonth = new Map<string, CollectionsMonth>();
	const entities = new Set<string>();

	// Rows arrive in month order; keep it rather than re-sorting formatted labels.
	for (const row of rows) {
		if (typeof row.MANUAL_PAID !== "number") {
			throw new Error(
				`collections-trend returned no MANUAL_PAID; got keys: ${Object.keys(row).join(", ")}`,
			);
		}

		entities.add(row.ENTITY);
		const existing = byMonth.get(row.MANUAL_PAID_MONTH);
		if (existing) {
			existing.total += row.MANUAL_PAID;
			existing[row.ENTITY] = row.MANUAL_PAID;
		} else {
			byMonth.set(row.MANUAL_PAID_MONTH, {
				month: monthLabel(row.MANUAL_PAID_MONTH),
				monthFull: monthLabelFull(row.MANUAL_PAID_MONTH),
				total: row.MANUAL_PAID,
				[row.ENTITY]: row.MANUAL_PAID,
			});
		}
	}

	return {
		months: [...byMonth.values()],
		entities: [...entities],
	};
}

