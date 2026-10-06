/**
 * Assign Case endpoints.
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
import type {
	AssignCase,
	AssignCaseListResponse,
	AssignCaseOptions,
	AssignCaseOptionsResponse,
	AssignCaseUpdateRequest,
	AssignCaseUpdateResponse,
	Entity,
} from "@/features/assign-case/data";

const BASE = SERVICE_PATHS.collection;

/** Drops blanks the backend pads its phone arrays with. */
function cleanNumbers(numbers: string[] | null): string[] {
	return (numbers ?? []).map((value) => value?.trim()).filter(Boolean);
}

/** Wire row → the shape the table renders. */
function toAssignCase(row: AssignCaseListResponse): AssignCase {
	return {
		// Coerced: the column has been seen as a numeric string. NaN when genuinely
		// absent, which disables editing for that row rather than posting a bad id.
		rowId: Number(row.ROW_ID),
		officerId: row.OFFICER_ID ?? "",
		officerName: row.OFFICER_NAME ?? row.OFFICER_ID ?? "",
		entity: row.ENTITY ?? "",
		accountNo: row.D_NO ?? "",
		nric: row.IC ?? "",
		name: row.CUST_NAME ?? "",
		// Raw "YYYY-MM" — the column header carries the meaning, and the raw value
		// sorts correctly as a string.
		agingMonth: row.AGING_MTH_START ?? "",
		outstanding: row.OUTSTANDING,
		manualPaidConfirm: row.MANUAL_PAID_CONFIRM,
		totalOutstanding: row.TOTAL_OUTSTANDING,
		mobileNumbers: cleanNumbers(row.MOBILE_NUMBER),
		officeNumbers: cleanNumbers(row.OFFICE_NUMBER),
		// Empty string and null both mean unset — normalise so the UI tests once.
		reason: row.OCCPN_GROUP || null,
		acctType: row.ACCT_TYPE || null,
		recentCallOutcome: row.RECENT_CALL_OUTCOME || null,
		callRemarks: row.CALL_REMARKS ?? null,
		employerName: row.EMPLOYER_NAME || null,
		employerAddress: row.EMPLOYER_ADDR || null,
		employerCity: row.EMPLOYER_CITY || null,
		employerPoscode: row.EMPLOYER_POSCODE || null,
		employerState: row.EMPLOYER_STATE || null,
		job: row.JOB || null,
		grade: row.GRADE || null,
		updatedAt: row.UPDATED_DATETIME ?? "",
		updatedBy: row.UPDATED_BY || null,
	};
}

/**
 * Every case for one lending entity — the Assign Case table.
 *
 * POST /service-collection/collection/query/assign-case/list
 *
 * Requires an entity; there is no "all entities" call. Richer than
 * `list-of-cases`: this is the only endpoint carrying ROW_ID, the phone arrays
 * and the outstanding balance.
 */
export async function getAssignCases(
	entity: Entity,
	accessToken?: string,
): Promise<AssignCase[]> {
	const rows = await api.post<AssignCaseListResponse[]>(
		`${BASE}/collection/query/assign-case/list`,
		{ entity },
		{ accessToken },
	);

	// The endpoint has answered with a bare array and, in some environments, with
	// an object wrapping one — accept either rather than rendering nothing.
	const list = Array.isArray(rows)
		? rows
		: Array.isArray((rows as { records?: AssignCaseListResponse[] })?.records)
			? (rows as { records: AssignCaseListResponse[] }).records
			: [];

	if (!Array.isArray(rows)) {
		console.warn(
			"assign-case/list did not return an array; got:",
			rows === null || rows === undefined
				? String(rows)
				: `${typeof rows} with keys [${Object.keys(rows as object).join(", ")}]`,
		);
	}

	// Every write is addressed by ROW_ID. A row without one can still be read, so
	// it is kept and logged rather than failing the whole page — but it cannot be
	// edited, and `toAssignCase` leaves its rowId NaN for the UI to disable.
	const missingRowId = list.filter(
		(row) => typeof row?.ROW_ID !== "number",
	).length;
	if (missingRowId > 0) {
		console.warn(
			`assign-case/list: ${missingRowId}/${list.length} rows carry no numeric ROW_ID; sample keys: [${Object.keys(list[0] ?? {}).join(", ")}]`,
		);
	}

	return list.map(toAssignCase);
}

/**
 * Dropdown options for the edit drawer — reasons, account types, collectors.
 *
 * POST /service-collection/collection/query/assign-case/options
 *
 * Fetched once with the page rather than per row: the lists are small and the
 * same for every case.
 */
export async function getAssignCaseOptions(
	accessToken?: string,
): Promise<AssignCaseOptions> {
	const result = await api.post<AssignCaseOptionsResponse>(
		`${BASE}/collection/query/assign-case/options`,
		undefined,
		{ accessToken },
	);

	return {
		reasons: result?.REASONS ?? [],
		acctTypes: result?.ACCT_TYPES ?? [],
		collectors: (result?.COLLECTORS ?? []).map((collector) => ({
			officerId: collector.OFFICER_ID,
			// Falls back to the id so a nameless collector is still selectable.
			name: collector.NAME || collector.OFFICER_ID,
			role: collector.ROLE ?? "",
		})),
	};
}

/**
 * Reassigns a case, or edits its reason, account type or phone numbers.
 *
 * POST /service-collection/collection/modify/assign-case/update
 *
 * A partial update: only `rowId` is required, and omitted fields stay
 * unchanged. Callers must therefore leave a field out rather than send null.
 *
 * The phone arrays REPLACE the stored list rather than appending, so a caller
 * editing numbers has to send the complete set.
 */
export async function updateAssignCase(
	body: AssignCaseUpdateRequest,
	accessToken?: string,
): Promise<AssignCase> {
	const row = await api.post<AssignCaseUpdateResponse>(
		`${BASE}/collection/modify/assign-case/update`,
		body,
		{ accessToken },
	);

	return toAssignCase(row);
}
