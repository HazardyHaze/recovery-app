/**
 * Types for the Assign Case page.
 *
 * Holds two kinds of thing:
 *   - API shapes, suffixed `*Request` / `*Response`
 *   - view types with no suffix, which never cross the wire
 *
 * Unlike the older features there are no mocks here: all three endpoints are
 * live, so the page renders from the API alone.
 */

/** Malaysian Ringgit, e.g. "RM 3,900,227.94". */
export function formatRM(value: number): string {
	return `RM ${new Intl.NumberFormat("en-MY", {
		minimumFractionDigits: 2,
		maximumFractionDigits: 2,
	}).format(value)}`;
}

/**
 * Lending entities the case list can be filtered by.
 *
 * `assign-case/list` requires exactly one per call — there is no "all" — so
 * the page filters by one at a time.
 */
export const ENTITIES = ["JP", "KWW", "JADI", "AIMD"] as const;

export type Entity = (typeof ENTITIES)[number];

/** The entity the page opens on. */
export const DEFAULT_ENTITY: Entity = "JP";

/**
 * Wire shape of /service-collection/collection/query/assign-case/list.
 *
 * Richer than `list-of-cases`: this is the only endpoint carrying the phone
 * arrays, the outstanding balance per case, and `ROW_ID` — the key every write
 * in this module is addressed by.
 */
export type AssignCaseListResponse = {
	ROW_ID: number;
	/** Collector the case is currently assigned to. */
	OFFICER_ID: string;
	/** Collector's display name; null when collector_user has no match. */
	OFFICER_NAME?: string | null;
	ENTITY: string;
	/** Account number. */
	D_NO: string;
	/** Customer NRIC. Named IC here, NRIC on list-of-cases. */
	IC: string;
	CUST_NAME: string;
	/** Month the debt began ageing, "YYYY-MM". */
	AGING_MTH_START: string;
	OUTSTANDING: number | null;
	MANUAL_PAID_CONFIRM: number | null;
	TOTAL_OUTSTANDING: number | null;
	/** Free-form remarks keyed by the backend; shape not documented. */
	CALL_REMARKS: Record<string, unknown> | null;
	/** Empty string when the case has never been called. */
	RECENT_CALL_OUTCOME: string;
	/** May be empty — a case can have no number on file. */
	MOBILE_NUMBER: string[] | null;
	OFFICE_NUMBER: string[] | null;
	/** Why the account fell into collections; one of the options list. */
	OCCPN_GROUP: string | null;
	ACCT_TYPE: string | null;
	JOB: string | null;
	GRADE: string | null;
	EMPLOYER_NAME: string | null;
	EMPLOYER_ADDR: string | null;
	EMPLOYER_CITY: string | null;
	EMPLOYER_POSCODE: string | null;
	EMPLOYER_STATE: string | null;
	UPDATED_DATETIME: string;
	UPDATED_BY: string | null;
	/**
	 * The loan's channel, looked up from the entity's loan table by D_NO.
	 * Null when no loan matches; optional for a backend not yet sending it.
	 */
	BLCODE?: string | null;
	/** The borrower's latest generated settlement; null when none generated. */
	SETTLEMENT_AMOUNT?: number | null;
	/** The loan's disbursement date, "YYYY-MM-DD"; null when no loan matches. */
	DISBURSED_DATE?: string | null;
	/** The borrower's home address in one line; null when none is on record. */
	FULL_ADDRESS?: string | null;
	/** The loan's amount (offered_amount); null when no loan matches. */
	LOAN_AMOUNT?: number | null;
};

/** Body of assign-case/list. */
export type AssignCaseListRequest = {
	entity: Entity;
};

/**
 * A case as the Assign Case table renders it.
 *
 * Keeps the phone numbers as arrays rather than collapsing to one, because
 * editing them is the point of this page.
 */
export type AssignCase = {
	/** ROW_ID — unique, unlike D_NO, so it keys rows directly. */
	rowId: number;
	officerId: string;
	/** What the table shows for the collector: their name, else their id. */
	officerName: string;
	entity: string;
	/** The loan's channel; null when none was found. */
	blCode: string | null;
	accountNo: string;
	nric: string;
	name: string;
	/** Month the debt began ageing, raw "YYYY-MM" as the API returns it. */
	agingMonth: string;
	/** Null when the endpoint carries no figure for the case. */
	outstanding: number | null;
	/** Manual payments confirmed against the case. */
	manualPaidConfirm: number | null;
	totalOutstanding: number | null;
	mobileNumbers: string[];
	officeNumbers: string[];
	/** Null when unset — shown as "None", not an empty badge. */
	reason: string | null;
	acctType: string | null;
	/** Short outcome code, e.g. "PTP". Null when never called. */
	recentCallOutcome: string | null;
	/**
	 * Free-form remarks keyed by the backend. Rendered as a count, since the
	 * shape is undocumented and has come back as both {} and null.
	 */
	callRemarks: Record<string, unknown> | null;
	/** The latest update's type (PROMISE, CALL, …); null when never touched. */
	remark: string | null;
	/** Latest generated settlement; null when none has been generated. */
	settlement: number | null;
	/** The loan's disbursement date, "YYYY-MM-DD"; null when unknown. */
	disbursedDate: string | null;
	/** The borrower's home address in one line; null when none is on record. */
	fullAddress: string | null;
	/** The loan's amount; null when no loan matches. */
	loanAmount: number | null;
	employerName: string | null;
	/** Employer address parts, joined for display. */
	employerAddress: string | null;
	employerCity: string | null;
	employerPoscode: string | null;
	employerState: string | null;
	job: string | null;
	grade: string | null;
	/** Raw "YYYY-MM-DDTHH:mm:ss"; only ever compared, so left unparsed. */
	updatedAt: string;
	updatedBy: string | null;
};

/**
 * Wire shape of /service-collection/collection/query/assign-case/options.
 *
 * Drives the three dropdowns in the edit drawer. Fetched once with the page
 * rather than per-row.
 */
export type AssignCaseOptionsResponse = {
	REASONS: string[];
	ACCT_TYPES: string[];
	COLLECTORS: { OFFICER_ID: string; NAME: string | null; ROLE: string }[];
};

/** One assignable collector. */
export type Collector = {
	officerId: string;
	name: string;
	role: string;
};

/** The three option lists, as the drawer consumes them. */
export type AssignCaseOptions = {
	reasons: string[];
	acctTypes: string[];
	collectors: Collector[];
};

/**
 * Body of /service-collection/collection/modify/assign-case/update.
 *
 * The case is addressed by `dNo` (D_NO_REQUIRED without it). `entity` is
 * only needed when that D_NO exists under two entities — ENTITY_REQUIRED
 * otherwise — so this page always sends it. Omitted fields stay unchanged —
 * so this is a partial update, and a field must be left out rather than sent
 * null to mean "no change".
 *
 * The phone arrays REPLACE what is stored; they do not append. Send the full
 * list every time, or numbers not included are dropped.
 */
export type AssignCaseUpdateRequest = {
	dNo: string;
	entity?: string;
	officerId?: string;
	reason?: string;
	acctType?: string;
	mobileNumbers?: string[];
	officeNumbers?: string[];
};

/** Response of assign-case/update — the updated case, same shape as the list. */
export type AssignCaseUpdateResponse = AssignCaseListResponse;

/** Rows per page in the table. */
export const ASSIGN_CASE_PAGE_SIZE = 50;

/** Initials for an avatar fallback: "AHMAD BIN ALI" → "AB". */
export function initials(name: string): string {
	return name
		.split(/\s+/)
		.filter(Boolean)
		.slice(0, 2)
		.map((part) => part[0]?.toUpperCase() ?? "")
		.join("");
}

/**
 * The remark chip's text per update type — as on Home, whose labels these
 * mirror (features don't import one another).
 */
const REMARK_LABELS: Record<string, string> = {
	PROMISE: "Promised",
	CALL: "Called",
	PAYMENT: "Paid",
	FOLLOW_UP: "Follow up",
};

/** A known update type's label, or the raw value if unrecognised. */
export function remarkLabel(remark: string): string {
	return REMARK_LABELS[remark] ?? remark;
}

/**
 * The latest update's type from a case's CALL_REMARKS history — entries are
 * appended, so the last is the newest. Null for a case never updated ({} or
 * an empty list).
 */
export function latestRemark(history: unknown): string | null {
	if (!Array.isArray(history) || history.length === 0) return null;
	const last = history[history.length - 1] as { type?: unknown } | null;
	return typeof last?.type === "string" && last.type.trim() ? last.type.trim() : null;
}
