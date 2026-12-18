/**
 * Call-analytics endpoints.
 *
 * The whole Overview page comes from one call — the Supabase-backed call log —
 * with every card, chart and bar derived from those rows here rather than in
 * the components. That mirrors how the legacy dashboard did it, except the
 * aggregation runs server-side so the page ships finished figures.
 *
 * Conventions:
 *   - Wire shapes live in ./data.ts suffixed `*Response`
 *   - Return the parsed body, not the Response — callers shouldn't unwrap twice
 *   - Reads are POST with no body; the backend answers 500 to a GET
 */

import { api } from "@/lib/api/client";
import { SERVICE_PATHS } from "@/lib/api/config";
import { isRecordingKey, RECORDINGS_BUCKET } from "@/lib/recording-key";
import type {
	CallAnalytics,
	CallLog,
	CallLogResponse,
	CallStat,
	CallTrend,
	CallsPerDayPoint,
	CallsPerOfficer,
	OfficerCalls,
	WeekDay,
	WeeklyDuration,
} from "@/features/analytics/data";

const BASE = SERVICE_PATHS.collection;

/**
 * Collections runs out of Kuala Lumpur, so day and week boundaries are fixed to
 * UTC+8 rather than read from the server's clock — otherwise a host in another
 * zone would bucket the early-morning calls into the previous day.
 */
const TZ_OFFSET_MS = 8 * 60 * 60 * 1000;

/** Shift a UTC instant into KL local time, so the UTC getters read as KL. */
function toLocal(iso: string): Date | null {
	const parsed = new Date(iso);
	if (Number.isNaN(parsed.getTime())) return null;
	return new Date(parsed.getTime() + TZ_OFFSET_MS);
}

/** Format seconds as "Xh Ym" / "Ym Zs" / "Zs" for the duration cards. */
function humanDuration(secs: number): string {
	const h = Math.floor(secs / 3600);
	const m = Math.floor((secs % 3600) / 60);
	const s = secs % 60;
	if (h > 0) return `${h}h ${m}m`;
	if (m > 0) return `${m}m ${s}s`;
	return `${s}s`;
}

/**
 * "2026-09-24" → "Sep 24" for the chart axis.
 *
 * Formatted with en-US rather than en-MY on purpose: the Malaysian locale
 * renders "24 Sept", which is both wider and a different order than the axis
 * was designed around.
 */
function dayLabel(key: string): string {
	const [year, month, day] = key.split("-").map(Number);
	return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString("en-US", {
		month: "short",
		day: "numeric",
		timeZone: "UTC",
	});
}

type Metrics = {
	total: number;
	connected: number;
	connectionRate: number;
	totalSecs: number;
	avgSecs: number;
};

/**
 * The five headline metrics for a subset of calls.
 *
 * "Connected" is ANSWERED_AT being present, but the average duration divides
 * only by calls that actually ran (DURATION_SEC > 0) — a call can be answered
 * and hang up at zero seconds, and counting those would drag the average down.
 */
function computeMetrics(rows: CallLogResponse[]): Metrics {
	const total = rows.length;
	const connected = rows.filter((row) => row.ANSWERED_AT).length;
	const answered = rows.filter((row) => (row.DURATION_SEC ?? 0) > 0);
	const answeredSecs = answered.reduce(
		(sum, row) => sum + (row.DURATION_SEC ?? 0),
		0,
	);
	const totalSecs = rows.reduce((sum, row) => sum + (row.DURATION_SEC ?? 0), 0);

	return {
		total,
		connected,
		connectionRate: total ? Math.round((connected / total) * 1000) / 10 : 0,
		totalSecs,
		avgSecs: answered.length ? Math.round(answeredSecs / answered.length) : 0,
	};
}

/**
 * One metric's week-over-week chip.
 *
 * A zero baseline has no percentage: "+100%" would read as a doubling and be
 * indistinguishable from a real one, so it is reported as "New" instead. Both
 * weeks empty is "No change" rather than a misleading +0%.
 */
function chipFor(
	current: number,
	previous: number,
): { delta: string; trend: CallTrend } {
	if (previous === 0) {
		return current === 0
			? { delta: "No change", trend: "flat" }
			: { delta: "New this week", trend: "new" };
	}

	const change = Math.round(((current - previous) / previous) * 1000) / 10;
	if (change === 0) return { delta: "No change", trend: "flat" };

	return {
		// One decimal place only when it carries information — "+12%" beats
		// "+12.0%" in a chip this small.
		delta: `${change > 0 ? "+" : ""}${Number.isInteger(change) ? change : change.toFixed(1)}%`,
		trend: change > 0 ? "up" : "down",
	};
}

/** Midnight Sunday of the week containing `at`, in KL time. */
function startOfWeek(at: Date): Date {
	const start = new Date(at);
	start.setUTCDate(start.getUTCDate() - start.getUTCDay());
	start.setUTCHours(0, 0, 0, 0);
	return start;
}

/**
 * The five stat cards.
 *
 * Note the two different windows, carried over from the legacy dashboard: the
 * headline `value` is all-time across the whole log, while the chip beside it
 * compares this week against last. So "118 calls, +12% vs last week" means 118
 * ever and a busier week — not 118 this week.
 */
function buildStats(entries: CallLogResponse[], now: Date): CallStat[] {
	const stats = computeMetrics(entries);

	// This week against last week, for the trend chips.
	const thisWeekStart = startOfWeek(now);
	const lastWeekStart = new Date(thisWeekStart);
	lastWeekStart.setUTCDate(lastWeekStart.getUTCDate() - 7);

	const inWeek = (row: CallLogResponse, start: Date) => {
		const at = row.CREATED_AT ? toLocal(row.CREATED_AT) : null;
		if (!at) return false;
		const end = new Date(start);
		end.setUTCDate(end.getUTCDate() + 7);
		return at >= start && at < end;
	};

	const thisWeek = computeMetrics(entries.filter((r) => inWeek(r, thisWeekStart)));
	const lastWeek = computeMetrics(entries.filter((r) => inWeek(r, lastWeekStart)));

	return [
		{
			key: "total",
			label: "Total Calls",
			value: stats.total.toLocaleString(),
			icon: "calls",
			...chipFor(thisWeek.total, lastWeek.total),
		},
		{
			key: "connected",
			label: "Connected",
			value: stats.connected.toLocaleString(),
			icon: "connected",
			...chipFor(thisWeek.connected, lastWeek.connected),
		},
		{
			key: "rate",
			label: "Connection Rate",
			value: `${stats.connectionRate}%`,
			icon: "rate",
			...chipFor(thisWeek.connectionRate, lastWeek.connectionRate),
		},
		{
			key: "avg",
			label: "Avg Duration",
			value: humanDuration(stats.avgSecs),
			icon: "duration",
			...chipFor(thisWeek.avgSecs, lastWeek.avgSecs),
		},
		{
			key: "total-duration",
			label: "Total Call Duration",
			value: humanDuration(stats.totalSecs),
			icon: "total-duration",
			...chipFor(thisWeek.totalSecs, lastWeek.totalSecs),
		},
	];
}

/** Total and connected call counts per calendar day, oldest first. */
function buildCallsPerDay(entries: CallLogResponse[]): CallsPerDayPoint[] {
	const byDay = new Map<string, { total: number; connected: number }>();

	for (const row of entries) {
		const at = row.CREATED_AT ? toLocal(row.CREATED_AT) : null;
		if (!at) continue;

		const key = at.toISOString().slice(0, 10);
		const bucket = byDay.get(key) ?? { total: 0, connected: 0 };
		bucket.total += 1;
		if (row.ANSWERED_AT) bucket.connected += 1;
		byDay.set(key, bucket);
	}

	// Sorted on the ISO key, not the formatted label — "Sep 4" would otherwise
	// sort before "Sep 24" and zig-zag the chart.
	return [...byDay.entries()]
		.sort(([a], [b]) => a.localeCompare(b))
		.map(([key, { total, connected }]) => ({
			date: dayLabel(key),
			total,
			connected,
		}));
}

/**
 * Display names for call-log officer ids the backend can't name, keyed by the
 * id's local part (before "@"), lowercase.
 *
 * A stopgap: these officers' login ids don't match their collector_user row,
 * so the call list comes back without OFFICER_NAME for them. Remove an entry
 * once the data is fixed and the backend names them itself — a name from the
 * backend always wins over this list.
 */
const OFFICER_NAME_OVERRIDES: Record<string, string> = {
	atiqah: "NOR ATIQAH",
};

/**
 * The officer's name, else their id. Ids arrive as email addresses, and the
 * domain is noise on a chart or in a cell, so only the local part is kept.
 */
function officerLabel(row: CallLogResponse): string {
	if (row.OFFICER_NAME) return row.OFFICER_NAME;
	const localPart = (row.OFFICER_ID || "").split("@")[0];
	return OFFICER_NAME_OVERRIDES[localPart.trim().toLowerCase()] ?? localPart;
}

/** Busiest six officers by call volume. */
function tallyOfficers(entries: CallLogResponse[]): OfficerCalls[] {
	const byOfficer = new Map<string, OfficerCalls>();

	for (const row of entries) {
		const name = officerLabel(row) || "Unknown";
		const officer = byOfficer.get(name) ?? {
			name,
			officerId: row.OFFICER_ID ?? "",
			total: 0,
			connected: 0,
		};
		officer.total += 1;
		if (row.ANSWERED_AT) officer.connected += 1;
		byOfficer.set(name, officer);
	}

	// Uncapped: the card scrolls, and a per-day view would otherwise hide
	// whoever was quiet that day.
	return [...byOfficer.values()].sort((a, b) => b.total - a.total);
}

/**
 * Calls per officer, all-time and for each KL day that has calls.
 *
 * Today is always present, even with no calls yet, because it is the card's
 * default view — an empty today should read "no calls today", not silently
 * fall back to some earlier day.
 */
function buildCallsPerOfficer(
	entries: CallLogResponse[],
	now: Date,
): CallsPerOfficer {
	const byDay = new Map<string, CallLogResponse[]>();
	for (const row of entries) {
		const at = row.CREATED_AT ? toLocal(row.CREATED_AT) : null;
		if (!at) continue;
		const key = at.toISOString().slice(0, 10);
		const rows = byDay.get(key) ?? [];
		rows.push(row);
		byDay.set(key, rows);
	}

	const today = now.toISOString().slice(0, 10);
	if (!byDay.has(today)) byDay.set(today, []);

	return {
		total: tallyOfficers(entries),
		today,
		// Newest first — the order the card steps back through.
		days: [...byDay.entries()]
			.sort(([a], [b]) => b.localeCompare(a))
			.map(([key, rows]) => ({
				key,
				label: dayLabel(key),
				officers: tallyOfficers(rows),
			})),
	};
}

/**
 * RECORDING_URL → either an S3 key to sign or an already-playable URL.
 *
 * Despite the field's name the observed value is a bare object key
 * (`collectiondialer-recording/<file>.wav`). An `s3://bucket/key` URI is also
 * accepted, since the column is named as a URL and may hold one. A real
 * `http(s)` value is passed through untouched — it is already playable, and
 * signing it would be wrong.
 */
function recordingRefOf(value: string | null): {
	recordingKey: string | null;
	recordingUrl: string | null;
} {
	const none = { recordingKey: null, recordingUrl: null };
	const raw = value?.trim();
	if (!raw) return none;

	if (/^https?:\/\//i.test(raw)) {
		return { recordingKey: null, recordingUrl: raw };
	}

	if (raw.startsWith("s3://")) {
		const withoutScheme = raw.slice("s3://".length);
		const slash = withoutScheme.indexOf("/");
		if (slash === -1) return none;
		const bucket = withoutScheme.slice(0, slash);
		const key = withoutScheme.slice(slash + 1);
		// A URI naming some other bucket is not ours to sign.
		if (bucket !== RECORDINGS_BUCKET || !isRecordingKey(key)) return none;
		return { recordingKey: key, recordingUrl: null };
	}

	// Leading slashes would stop the key matching the expected prefix.
	const key = raw.replace(/^\/+/, "");
	// Checked here as well as in the route: a key the route would reject should
	// render as "no recording" rather than as a play link that 400s on click.
	return key && isRecordingKey(key)
		? { recordingKey: key, recordingUrl: null }
		: none;
}

/**
 * Wire rows → table rows, newest call first.
 *
 * Sorted here rather than in the table so the default order is the same on the
 * server render as after hydration, and so the client does not re-sort every
 * row on mount.
 */
function buildLogs(entries: CallLogResponse[]): CallLog[] {
	return entries
		.map((row) => {
			const createdAtMs = row.CREATED_AT ? Date.parse(row.CREATED_AT) : NaN;
			return {
				// Blank ids would collide as React keys; fall back to the call's
				// position, which is unique within one response.
				id: row.CALL_ID,
				officer: officerLabel(row),
				officerId: row.OFFICER_ID ?? "",
				customerName: row.CUSTOMER_NAME,
				phoneNumber: row.PHONE_NUMBER,
				status: row.STATUS,
				createdAt: row.CREATED_AT,
				answeredAt: row.ANSWERED_AT,
				endedAt: row.ENDED_AT,
				durationSec: row.DURATION_SEC,
				hangupCause: row.HANGUP_CAUSE,
				...recordingRefOf(row.RECORDING_URL),
				// NaN for an unparseable stamp, normalised to 0 so it sorts last
				// rather than poisoning every comparison it takes part in.
				createdAtMs: Number.isNaN(createdAtMs) ? 0 : createdAtMs,
			};
		})
		.map((row, index) => ({ ...row, id: row.id || `call-${index}` }))
		.sort((a, b) => b.createdAtMs - a.createdAtMs);
}

const DAY_LABELS = ["S", "M", "T", "W", "T", "F", "S"];

/** Call seconds per weekday for the current week, plus an adaptive total. */
function buildWeekly(entries: CallLogResponse[], now: Date): WeeklyDuration {
	const start = startOfWeek(now);
	const end = new Date(start);
	end.setUTCDate(end.getUTCDate() + 7);

	const seconds = [0, 0, 0, 0, 0, 0, 0];
	for (const row of entries) {
		if (!row.DURATION_SEC) continue;
		const at = row.CREATED_AT ? toLocal(row.CREATED_AT) : null;
		if (!at || at < start || at >= end) continue;
		seconds[at.getUTCDay()] += row.DURATION_SEC;
	}

	const totalSecs = seconds.reduce((sum, s) => sum + s, 0);
	const todayIndex = now.getUTCDay();

	// Seconds → minutes → hours, so a sparse week reads "4 Min" rather than
	// rounding away to "0.1 Hr".
	const total =
		totalSecs >= 3600
			? `${(totalSecs / 3600).toFixed(1)} Hr`
			: totalSecs >= 60
				? `${Math.round(totalSecs / 60)} Min`
				: `${totalSecs} Sec`;

	const days: WeekDay[] = DAY_LABELS.map((label, index) => ({
		label,
		seconds: seconds[index],
		active: index === todayIndex,
	}));

	return { total, days };
}

/** Rows per page the calls/list endpoint returns; a shorter page is the last. */
const CALLS_PAGE_SIZE = 500;

/**
 * How many pages a per-customer lookup will read before giving up — 10,000
 * calls. The endpoint cannot filter, so without a cap a very long log would
 * mean an unbounded run of requests every time a case's tab opens.
 */
const MAX_CALL_PAGES = 20;

/**
 * Every call placed to one customer — the Call Logs tab on a case.
 *
 * POST /service-collection/collection/query/supabase/calls/list?page=N
 *
 * The endpoint takes no customer filter, only a page number, so this reads
 * pages newest-first until one comes back short and keeps the rows whose
 * CUSTOMER_ID matches. Calls are placed with the customer's NRIC as
 * customer_id, so that is what is matched on.
 */
export async function getCustomerCallLogs(
	nric: string,
	accessToken?: string,
): Promise<CallLog[]> {
	const target = nric.trim();
	const matches: CallLogResponse[] = [];

	for (let page = 0; page < MAX_CALL_PAGES; page++) {
		const rows = await api.post<CallLogResponse[]>(
			`${BASE}/collection/query/supabase/calls/list?page=${page}`,
			undefined,
			{ accessToken },
		);
		if (!Array.isArray(rows)) {
			throw new Error(
				`calls/list did not return an array; got ${typeof rows}`,
			);
		}

		for (const row of rows) {
			if ((row.CUSTOMER_ID ?? "").trim() === target) matches.push(row);
		}
		if (rows.length < CALLS_PAGE_SIZE) break;
	}

	return buildLogs(matches);
}

/**
 * One page of the call log, newest first — for reaching back past the first
 * page when the date filter asks for older calls.
 *
 * POST /service-collection/collection/query/supabase/calls/list?page=N
 *
 * `last` is true when the page came back short: there is nothing older.
 */
export async function getCallLogPage(
	page: number,
	accessToken?: string,
): Promise<{ logs: CallLog[]; last: boolean }> {
	const rows = await api.post<CallLogResponse[]>(
		`${BASE}/collection/query/supabase/calls/list?page=${page}`,
		undefined,
		{ accessToken },
	);
	if (!Array.isArray(rows)) {
		throw new Error(`calls/list did not return an array; got ${typeof rows}`);
	}
	return { logs: buildLogs(rows), last: rows.length < CALLS_PAGE_SIZE };
}

/** How many pages the date filter will read back through — 10,000 calls. */
export const MAX_CALL_LOG_PAGES = MAX_CALL_PAGES;

/**
 * Every figure on the Overview page, derived from the call log.
 *
 * POST /service-collection/collection/query/supabase/calls/list
 *
 * Takes no filters — the endpoint returns the full log and the page summarises
 * all of it, with the week-over-week chips comparing slices of the same rows.
 */
export async function getCallAnalytics(
	accessToken?: string,
): Promise<CallAnalytics> {
	const rows = await api.post<CallLogResponse[]>(
		`${BASE}/collection/query/supabase/calls/list`,
		undefined,
		{ accessToken },
	);

	// An empty log is a valid answer (no calls yet); a non-array is a contract
	// break worth surfacing rather than rendering as a page full of zeroes.
	if (!Array.isArray(rows)) {
		throw new Error(
			`calls/list did not return an array; got ${typeof rows}`,
		);
	}

	// One clock for every derivation below, so the week boundary can't shift
	// between the stat chips and the Progress bars mid-computation.
	const now = new Date(Date.now() + TZ_OFFSET_MS);

	return {
		stats: buildStats(rows, now),
		callsPerDay: buildCallsPerDay(rows),
		callsTotal: rows.length,
		callsPerOfficer: buildCallsPerOfficer(rows, now),
		weekly: buildWeekly(rows, now),
		logs: buildLogs(rows),
	};
}
