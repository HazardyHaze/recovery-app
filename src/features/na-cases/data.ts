/** Shapes for the NA Cases page. */

/**
 * Wire shape of one row from /collection/query/na-case/list — a case whose
 * latest call outcome is NA, from collector_case_remarks.
 */
export type NaCaseResponse = {
	ENTITY: string | null;
	/** Account number. */
	D_NO: string | null;
	CUST_NAME: string | null;
	/** Customer NRIC — named NRIC on list-of-cases, IC on assign-case/list. */
	ID_NUMBER: string | null;
	/** Month the debt began ageing, "YYYY-MM". */
	AGING_MTH_START: string | null;
	/** How the account is failing, e.g. "STOP PAYMENT". */
	ACCT_TYPE: string | null;
	/** Why the account fell into collections, e.g. "RESIGNED". */
	OCCPN_GROUP: string | null;
	OFFICER_ID: string | null;
	/** Collector's display name; null when collector_user has no match. */
	OFFICER_NAME?: string | null;
	ROW_ID: number | string | null;
	/** The loan's channel, from the entity's loan table; null when none matches. */
	BLCODE?: string | null;
};

/** One NA case, as the page renders it. */
export type NaCase = {
	/** Unique row key. Falls back to account-plus-index when ROW_ID is absent. */
	id: string;
	/** Null when the payload carried no usable ROW_ID; writes need one. */
	rowId: number | null;
	officerId: string;
	/** Collector's name, else their id; "" when unassigned. */
	officerName: string;
	entity: string;
	/** The loan's channel; null when none was found. */
	blCode: string | null;
	accountNo: string;
	nric: string;
	name: string;
	/** Raw "YYYY-MM", which sorts correctly as a string. */
	agingMonth: string;
	reason: string | null;
	acctType: string | null;
};

/** Rows per page. */
export const NA_CASE_PAGE_SIZE = 50;

/** "ROHIMAH BINTI AHMAD" → "RB". */
export function initials(name: string): string {
	const parts = name.trim().split(/\s+/);
	return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase();
}
