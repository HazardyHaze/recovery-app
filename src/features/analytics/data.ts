/**
 * Shapes for the call-analytics Overview page.
 *
 * One endpoint feeds this whole page — the call-log list — and every figure on
 * it is derived from those rows in `api.ts`. The view types below are what the
 * components consume; `CallLogResponse` is the only wire shape.
 */

/** Wire shape: one row of the Supabase-backed call log. */
export type CallLogResponse = {
	CALL_ID: string;
	OFFICER_ID: string;
	/** Collector's display name, where the source provides one. */
	OFFICER_NAME?: string | null;
	CUSTOMER_ID: string;
	CUSTOMER_NAME: string | null;
	PHONE_NUMBER: string;
	STATUS: string;
	STARTED_AT: string | null;
	ANSWERED_AT: string | null;
	ENDED_AT: string | null;
	DURATION_SEC: number | null;
	HANGUP_CAUSE: string | null;
	RECORDING_URL: string | null;
	CREATED_AT: string;
};

/**
 * One call, as the table renders it.
 *
 * Mapped out of `CallLogResponse` in `api.ts` so components never see DB
 * columns. Timestamps stay as raw ISO strings and are formatted at the edge —
 * the row needs both the readable form and the exact stamp for its tooltip.
 */
export type CallLog = {
	/** CALL_ID — stable React key. */
	id: string;
	/** Officer name with the email domain dropped. */
	officer: string;
	/** Raw OFFICER_ID (a login email) — what the collector badge's colour is keyed by. */
	officerId: string;
	customerName: string | null;
	phoneNumber: string;
	status: string;
	/** Raw ISO stamps; null where the call never reached that stage. */
	createdAt: string;
	answeredAt: string | null;
	endedAt: string | null;
	durationSec: number | null;
	hangupCause: string | null;
	/**
	 * S3 object key, not a URL — despite the wire field being RECORDING_URL.
	 * Recordings live in the private `aicity-call-recordings` bucket under
	 * `collectiondialer-recording/`, so playback goes through `/api/recordings`,
	 * which signs a short-lived link. Null when the call was not recorded.
	 */
	recordingKey: string | null;
	/**
	 * Set instead of `recordingKey` when the row already carries a playable
	 * http(s) URL, which is linked as-is rather than signed. Only one of the two
	 * is ever populated.
	 */
	recordingUrl: string | null;
	/** Epoch ms of CREATED_AT, so the date column sorts on a number. */
	createdAtMs: number;
};

/** Rows per page in the call-log table. */
export const CALL_LOG_PAGE_SIZE = 50;

/**
 * Tone per call status, driving the row's chip.
 *
 * Keyed on the lowercased status. Anything unrecognised falls back to neutral
 * rather than going uncoloured, so a new backend status still renders.
 */
export type StatusTone = "good" | "info" | "warn" | "bad" | "neutral";

export const STATUS_TONES: Record<string, StatusTone> = {
	completed: "good",
	in_progress: "info",
	ringing: "info",
	no_answer: "warn",
	busy: "warn",
	failed: "bad",
};

/** Format seconds as m:ss, or h:mm:ss past an hour. */
export function formatDuration(secs: number | null): string {
	if (secs === null || secs === undefined) return "";
	const h = Math.floor(secs / 3600);
	const m = Math.floor((secs % 3600) / 60);
	const s = secs % 60;
	const pad = (n: number) => String(n).padStart(2, "0");
	return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

/**
 * ISO stamp → "Sep 24, 10:08 AM" in KL time.
 *
 * Fixed to Asia/Kuala_Lumpur rather than the viewer's zone so the table agrees
 * with the charts, which bucket by KL day, and so a server render and the
 * client produce the same text.
 *
 * en-US, not en-MY: the Malaysian locale renders "24 Sept, 10:08 am", which
 * disagrees with the "Sep 24" the chart axis uses for the same day.
 */
export function formatCallTime(iso: string | null): string {
	if (!iso) return "";
	const at = new Date(iso);
	if (Number.isNaN(at.getTime())) return "";
	return at.toLocaleString("en-US", {
		day: "numeric",
		month: "short",
		hour: "numeric",
		minute: "2-digit",
		hour12: true,
		timeZone: "Asia/Kuala_Lumpur",
	});
}

/**
 * Which way a metric moved against last week.
 *
 * `new` is distinct from `up`: it means last week was zero, so there is no
 * ratio to report. Showing those as "+100%" reads as a doubling and is
 * indistinguishable from a real one.
 */
export type CallTrend = "up" | "down" | "flat" | "new";

export type CallStat = {
	key: string;
	label: string;
	value: string;
	/** Week-over-week change, pre-formatted (e.g. "+12.5%", "New", "No change"). */
	delta: string;
	/** Drives the delta chip's colour and arrow. */
	trend: CallTrend;
	icon: "calls" | "connected" | "rate" | "duration" | "total-duration";
};

export type CallsPerDayPoint = {
	date: string;
	total: number;
	connected: number;
};

export type OfficerCalls = {
	name: string;
	/** Raw OFFICER_ID — keys the name's colour, matching their badge elsewhere. */
	officerId: string;
	total: number;
	connected: number;
};

/** The Calls per Officer card: all-time, plus one breakdown per KL day. */
export type CallsPerOfficer = {
	total: OfficerCalls[];
	/** "YYYY-MM-DD" of today in KL — the card's default day. */
	today: string;
	/** Newest first; always includes today, even with no calls. */
	days: {
		/** "YYYY-MM-DD". */
		key: string;
		/** "Sep 24". */
		label: string;
		officers: OfficerCalls[];
	}[];
};

export type WeekDay = {
	label: string;
	/** Total call seconds logged on this weekday, current week. */
	seconds: number;
	/** True for today — the highlighted dot and bar. */
	active: boolean;
};

/** Everything the Progress card needs: the headline plus its seven bars. */
export type WeeklyDuration = {
	/** Adaptive total — "5.2 Hr" / "23 Min" / "45 Sec". */
	total: string;
	days: WeekDay[];
};

/** The whole Overview page in one payload, all derived from the call log. */
export type CallAnalytics = {
	stats: CallStat[];
	callsPerDay: CallsPerDayPoint[];
	callsTotal: number;
	callsPerOfficer: CallsPerOfficer;
	weekly: WeeklyDuration;
	/** Every call, newest first — the table below the charts. */
	logs: CallLog[];
};

/**
 * The call log's date filter: everything, one day, a range of days, or a
 * month. Days are Malaysian calendar days ("YYYY-MM-DD"), months "YYYY-MM".
 */
export type CallDateFilter =
	| { mode: "all" }
	| { mode: "day"; day: string }
	| { mode: "range"; from: string; to: string }
	| { mode: "month"; month: string };

export const ALL_DATES: CallDateFilter = { mode: "all" };

/** A call's Malaysian calendar day, "YYYY-MM-DD" — calls are stamped in UTC. */
export function callDay(createdAtMs: number): string {
	return new Date(createdAtMs + 8 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/** The last day of a "YYYY-MM" month, "YYYY-MM-DD". */
function lastDayOf(month: string): string {
	const [year, mon] = month.split("-").map(Number);
	const last = new Date(Date.UTC(year, mon, 0)).getUTCDate();
	return `${month}-${String(last).padStart(2, "0")}`;
}

/**
 * The first and last day a filter covers, inclusive; null for "all", or for a
 * filter not filled in yet. A range typed backwards is put the right way round.
 */
export function dateFilterBounds(
	filter: CallDateFilter,
): { from: string; to: string } | null {
	switch (filter.mode) {
		case "day":
			return filter.day ? { from: filter.day, to: filter.day } : null;
		case "range": {
			if (!filter.from && !filter.to) return null;
			// One end alone is still a usable bound: from it on, or up to it.
			const from = filter.from || "0000-01-01";
			const to = filter.to || "9999-12-31";
			return from <= to ? { from, to } : { from: to, to: from };
		}
		case "month":
			return filter.month
				? { from: `${filter.month}-01`, to: lastDayOf(filter.month) }
				: null;
		default:
			return null;
	}
}

/** "11 Nov 2026" from "2026-11-11". */
function shortDate(day: string): string {
	const [year, month, date] = day.split("-").map(Number);
	return new Date(Date.UTC(year, month - 1, date)).toLocaleDateString("en-GB", {
		day: "numeric",
		month: "short",
		year: "numeric",
		timeZone: "UTC",
	});
}

/** The filter as the toolbar button reads it, e.g. "1 Nov 2026 – 12 Nov 2026". */
export function dateFilterLabel(filter: CallDateFilter): string {
	if (!dateFilterBounds(filter)) return "All dates";
	switch (filter.mode) {
		case "day":
			return shortDate(filter.day);
		case "range":
			if (!filter.from) return `Until ${shortDate(filter.to)}`;
			if (!filter.to) return `From ${shortDate(filter.from)}`;
			return `${shortDate(filter.from <= filter.to ? filter.from : filter.to)} – ${shortDate(filter.from <= filter.to ? filter.to : filter.from)}`;
		case "month": {
			const [year, month] = filter.month.split("-").map(Number);
			return new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString("en-GB", {
				month: "long",
				year: "numeric",
				timeZone: "UTC",
			});
		}
		default:
			return "All dates";
	}
}
