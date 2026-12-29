/**
 * Home (accounts) endpoints.
 *
 * Each feature owns its own api.ts so a backend service change touches one
 * folder, and so the feature stays self-contained if it is ever split out.
 *
 * Conventions:
 *   - Wire shapes live in ./data.ts suffixed `*Request`/`*Response`
 *   - Only this feature's service prefix is used; never another's
 *   - Return the parsed body, not the Response — callers shouldn't unwrap twice
 *   - Map wire casing to camelCase here, so components never see DB columns
 *   - Reads are POST with no body; the backend answers 405 to a GET
 */

import { api } from "@/lib/api/client";
import { SERVICE_PATHS } from "@/lib/api/config";
import {
	ACTIVITY_KINDS,
	ACTIVITY_TITLES,
	CALL_OUTCOMES,
	FOLLOW_UP_OUTCOMES,
	PAYMENT_OUTCOMES,
	DEFAULT_NEW_CASE_RANGE,
	NEW_CASE_RANGES,
	assignedFromFor,
	formatRM,
	formatRemarkDate,
} from "@/features/home/data";
import type {
	ActivityItem,
	AddManualPaymentRow,
	AddedManualPayment,
	AddUpdateRequest,
	AddUpdateResponse,
	AmortisationRowLive,
	AmortisationScheduleResponse,
	AssignedCase,
	CaseFigures,
	CaseOutstandingManualResponse,
	CaseSettlementManualResponse,
	CasesByCollectorResponse,
	CaseFacetKey,
	CaseFacets,
	CaseFacetsResponse,
	CasePage,
	CasePageRequest,
	CasePageResponse,
	GetRemarksResponse,
	AssignCaseOptionsResponse,
	CaseClassificationOptions,
	SaveCaseClassificationRequest,
	SaveMobileNumbersRequest,
	NumberRemarks,
	Settlement,
	TotalSettlementRequest,
	TotalSettlementResponse,
	CaseDetail,
	AssignedTotals,
	CustomerInfoRequest,
	CustomerInfoResponse,
	CustomerInfoSection,
	DetailField,
	LoanApplicationRow,
	LoanDetailSectionData,
	LoanDetailsResponse,
	LoanListResponse,
	LoanOverviewEntry,
	ManualPaymentSearchResponse,
	LoanSearchResponse,
	LoanSearchSource,
	OfficerOutstanding,
	PromiseTotals,
	TotalCasesResponse,
	TotalOutstandingResponse,
	TotalPromiseResponse,
} from "@/features/home/data";

const BASE = SERVICE_PATHS.collection;
const SEARCH_BASE = SERVICE_PATHS.dashboard;
const LOANS_BASE = SERVICE_PATHS.loans;

/**
 * Assigned case count per officer — feeds the "Total Assigned" stat.
 *
 * POST /service-collection/collection/query/dashboard/total-cases
 *
 * Scoped to the caller's token: a recovery officer sees one row (their own).
 * Callers pass the session's accessToken — unauthenticated calls get a 401.
 */
export async function getAssignedTotals(
	accessToken?: string,
): Promise<AssignedTotals> {
	const result = await api.post<TotalCasesResponse>(
		`${BASE}/collection/query/dashboard/total-cases`,
		undefined,
		{ accessToken },
	);

	// A renamed column would otherwise surface as NaN in the UI rather than as
	// an error anyone can act on.
	if (typeof result?.TOTAL_ACCOUNTS !== "number") {
		throw new Error(
			`total-cases returned no TOTAL_ACCOUNTS; got keys: ${Object.keys(result ?? {}).join(", ")}`,
		);
	}

	return {
		accounts: result.TOTAL_ACCOUNTS,
		// Falls back to the account count rather than zero: an absent figure must
		// not read as "no customers".
		uniqueIc:
			typeof result.UNIQUE_IC === "number"
				? result.UNIQUE_IC
				: result.TOTAL_ACCOUNTS,
	};
}

/**
 * Outstanding balance per officer — feeds the "Total Outstanding" stat.
 *
 * POST /service-collection/collection/query/dashboard/total-outstanding
 *
 * Scoped to the caller's token: a recovery officer sees one row (their own).
 */
export async function getTotalOutstanding(
	accessToken?: string,
): Promise<OfficerOutstanding[]> {
	const rows = await api.post<TotalOutstandingResponse[]>(
		`${BASE}/collection/query/dashboard/total-outstanding`,
		undefined,
		{ accessToken },
	);

	return toArray(rows).map((row) => {
		// A renamed column would otherwise surface as NaN in the UI rather than
		// as an error anyone can act on.
		if (typeof row.TOTAL_OUTSTANDING !== "number") {
			throw new Error(
				`total-outstanding returned no TOTAL_OUTSTANDING; got keys: ${Object.keys(row).join(", ")}`,
			);
		}
		return {
			officerId: row.OFFICER_ID,
			casesWithOutstanding: row.CASES_WITH_OUTSTANDING,
			totalOutstanding: row.TOTAL_OUTSTANDING,
		};
	});
}

/**
 * Promised amount still awaited, and how many cases it spans — the Total
 * Promises card.
 *
 * POST /service-collection/collection/query/dashboard/total-promise
 *
 * Summed across the rows, since an admin gets one per collector.
 */
export async function getTotalPromise(
	accessToken?: string,
): Promise<PromiseTotals> {
	const rows = await api.post<TotalPromiseResponse[]>(
		`${BASE}/collection/query/dashboard/total-promise`,
		undefined,
		{ accessToken },
	);

	return toArray(rows).reduce<PromiseTotals>(
		(totals, row) => ({
			amount: totals.amount + (row.TOTAL_PROMISE_AMOUNT ?? 0),
			cases: totals.cases + (row.TOTAL_PROMISE_CASES ?? 0),
		}),
		{ amount: 0, cases: 0 },
	);
}

/** Combined outstanding balance and the number of cases carrying one. */
export async function getOutstandingSummary(
	accessToken?: string,
): Promise<{ total: number; caseCount: number }> {
	const rows = await getTotalOutstanding(accessToken);
	return {
		total: rows.reduce((sum, row) => sum + row.totalOutstanding, 0),
		caseCount: rows.reduce((sum, row) => sum + row.casesWithOutstanding, 0),
	};
}

/** "2021-12" → "Ageing since Dec 2021". Left as-is if the format ever changes. */
export function agingLabel(agingMonthStart: string): string {
	const match = /^(\d{4})-(\d{2})$/.exec(agingMonthStart);
	if (!match) return agingMonthStart;

	const [, year, month] = match;
	const date = new Date(Number(year), Number(month) - 1);
	return `Aging since ${date.toLocaleString("en-MY", {
		month: "short",
		year: "numeric",
	})}`;
}

/** Normalises MOBILE_NUMBER, which may arrive as an array, a bare string or null. */
function toNumberList(value: string[] | string | null | undefined): string[] {
	if (!value) return [];
	const list = Array.isArray(value) ? value : [value];
	return list.map((entry) => entry?.trim()).filter(Boolean);
}

/**
 * MOBILE_NUMBER_REMARKS as a number → remark map. Parses the JSON when it
 * arrives as a string, and drops blank remarks; anything malformed reads as
 * no remarks rather than failing the list.
 */
function toNumberRemarks(value: NumberRemarks | string | null | undefined): NumberRemarks {
	let parsed: unknown = value;
	if (typeof value === "string") {
		try {
			parsed = JSON.parse(value);
		} catch {
			return {};
		}
	}
	if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
	return Object.fromEntries(
		Object.entries(parsed as Record<string, unknown>)
			.filter((entry): entry is [string, string] => typeof entry[1] === "string")
			.map(([number, remark]) => [number.trim(), remark.trim()])
			.filter(([number, remark]) => number && remark),
	);
}

/**
 * Coerces a list field to an array before mapping over it.
 *
 * The backend collapses single-element lists to a bare object, which would
 * otherwise throw "x.map is not a function" and cost the whole response.
 * Wrapping keeps that one entry.
 *
 * An EMPTY list serialises as `{}` rather than `[]` — see CALL_REMARKS in
 * COLLECTION_API.md — so an object with no keys means "none", not "one blank
 * row". Wrapping that would render a phantom entry with every field undefined.
 */
function toArray<T>(value: T[] | T | null | undefined): T[] {
	if (value === null || value === undefined) return [];
	if (Array.isArray(value)) return value;
	// `{}` is the empty list, not a single row.
	if (typeof value === "object" && Object.keys(value as object).length === 0) {
		return [];
	}
	return [value];
}

/**
 * How many cases landed in the New Case page's default window (today) — the
 * sidebar badge.
 *
 * POST /service-collection/collection/query/dashboard/list-of-cases/page
 *
 * Asks for one row and reads TOTAL, with the same window the New Case page
 * opens on, so the badge and the page agree — rather than downloading every
 * case (~3 MB from list-of-cases) to count them.
 *
 * Revalidated rather than re-fetched per navigation: this runs in the shell on
 * every page, and a minute stale is fine for a queue marker.
 *
 * Returns null on failure rather than 0, so the badge can stay hidden instead
 * of claiming an empty queue the backend never confirmed.
 */
export async function getNewCaseCount(
	accessToken?: string,
): Promise<number | null> {
	const days =
		NEW_CASE_RANGES.find((option) => option.key === DEFAULT_NEW_CASE_RANGE)?.days ?? null;
	const request: CasePageRequest = {
		page: 1,
		size: 1,
		...(days !== null && { assignedFrom: assignedFromFor(days) ?? undefined }),
	};
	try {
		const result = await api.post<CasePageResponse | null>(
			`${BASE}/collection/query/dashboard/list-of-cases/page`,
			request,
			{ accessToken, next: { revalidate: 60 } },
		);
		return typeof result?.TOTAL === "number" ? result.TOTAL : null;
	} catch (error) {
		console.error("Could not load the new case count", error);
		return null;
	}
}

/** One list-of-cases row → the shape the case lists render. */
function toAssignedCase(
	row: CasesByCollectorResponse,
	index: number,
): AssignedCase {
	// Every detail tab is keyed by NRIC, so a renamed column would break the
	// whole pane silently rather than surfacing here.
	if (!row.NRIC) {
		throw new Error(
			`list-of-cases returned no NRIC; got keys: ${Object.keys(row).join(", ")}`,
		);
	}
	return {
		// ROW_ID is unique where D_NO is not; the index only guards a payload
		// that predates it.
		id: row.ROW_ID ? String(row.ROW_ID) : `${row.D_NO}#${index}`,
		name: row.CUST_NAME,
		accountNo: row.D_NO,
		nric: row.NRIC,
		entity: row.ENTITY,
		blCode: row.BLCODE?.trim() || null,
		officerId: row.OFFICER_ID?.trim() ?? "",
		officerName: row.OFFICER_NAME ?? row.OFFICER_ID?.trim() ?? "",
		agingMonth: agingLabel(row.AGING_MTH_START),
		agingStart: row.AGING_MTH_START ?? "",
		updatedAt: row.UPDATED_DATETIME ?? "",
		assignedAt: row.ASSIGNED_DATETIME ?? "",
		// Empty string means never called — normalise to null so the UI can
		// test it.
		callOutcome:
			row.RECENT_CALL_OUTCOME_DESC || row.RECENT_CALL_OUTCOME || null,
		remark: row.CALL_REMARKS || null,
		// Empty string and null both mean unset — normalise so the UI tests once.
		reason: row.OCCPN_GROUP || null,
		acctType: row.ACCT_TYPE || null,
		mobileNumbers: toNumberList(row.MOBILE_NUMBER),
		numberRemarks: toNumberRemarks(row.MOBILE_NUMBER_REMARKS),
		outstanding: typeof row.OUTSTANDING === "number" ? row.OUTSTANDING : null,
		settlement:
			typeof row.SETTLEMENT_AMOUNT === "number" ? row.SETTLEMENT_AMOUNT : null,
		disbursedDate: row.DISBURSED_DATE?.trim() || null,
		fullAddress: row.FULL_ADDRESS?.trim() || null,
		loanAmount: typeof row.LOAN_AMOUNT === "number" ? row.LOAN_AMOUNT : null,
		rowId: typeof row.ROW_ID === "number" ? row.ROW_ID : null,
	};
}

/**
 * One page of the caller's cases, filtered, searched and sorted on the
 * backend — Home (Temporary).
 *
 * POST /service-collection/collection/query/dashboard/list-of-cases/page
 *
 * The same rows as list-of-cases, CASES_PAGE_SIZE at a time, so the page never
 * downloads the whole caseload. Throws when the backend refuses (HTTP 200 with
 * no ROWS), so the caller can keep showing the last good page.
 */
export async function getCasePage(
	request: CasePageRequest,
	accessToken?: string,
	signal?: AbortSignal,
): Promise<CasePage> {
	const result = await api.post<CasePageResponse | null>(
		`${BASE}/collection/query/dashboard/list-of-cases/page`,
		request,
		{ accessToken, signal },
	);
	if (!result || typeof result.TOTAL !== "number") {
		throw new Error("The case list page was not returned.");
	}
	return {
		cases: toArray(result.ROWS).map((row, index) =>
			toAssignedCase(row, (request.page - 1) * request.size + index),
		),
		total: result.TOTAL,
	};
}

/**
 * The filter panel's options — every value each filter can take over the
 * caller's caseload — and the caseload's size.
 *
 * POST /service-collection/collection/query/dashboard/list-of-cases/facets
 */
export async function getCaseFacets(accessToken?: string): Promise<CaseFacets> {
	const result = await api.post<CaseFacetsResponse | null>(
		`${BASE}/collection/query/dashboard/list-of-cases/facets`,
		undefined,
		{ accessToken },
	);
	if (!result || typeof result.TOTAL !== "number") {
		throw new Error("The case list filters were not returned.");
	}
	const values = (key: CaseFacetKey) =>
		toArray(result[key]).map((entry) => entry.VALUE?.trim() || null);
	return {
		total: result.TOTAL,
		officers: toArray(result.OFFICERS).map((officer) => ({
			id: officer.OFFICER_ID?.trim() || null,
			name: officer.OFFICER_NAME?.trim() || null,
		})),
		values: {
			remark: values("remark"),
			callOutcome: values("callOutcome"),
			reason: values("reason"),
			entity: values("entity"),
			agingStart: values("agingStart"),
			blCode: values("blCode"),
		},
	};
}

/**
 * Logs an activity against a case — the Add Update drawer.
 *
 * POST /service-collection/collection/modify/case/add-update
 *
 * `rowId` identifies the collection row, not the loan. Only the fields the
 * body's `type` calls for are sent; the backend ignores the rest.
 */
export async function addCaseUpdate(
	body: AddUpdateRequest,
	accessToken?: string,
): Promise<AddUpdateResponse> {
	return api.post<AddUpdateResponse>(
		`${BASE}/collection/modify/dashboard/add-update`,
		body,
		{ accessToken },
	);
}

/**
 * Records a manual payment for Finance to confirm — Add Update's Payment.
 *
 * POST /service-collection/collection/modify/manual-payment/add-payment
 *
 * The backend files it as "Pending Finance", which is what feeds the Manual
 * Pending card. It takes a list; this sends one row.
 *
 * Throws when nothing was saved: the backend refuses (REQUIRED_FIELDS_MISSING,
 * MANUAL_PAYMENT_ADD_FAILED) with HTTP 200 and no rows, so success is read
 * from the inserted rows it returns rather than from the status code.
 */
export async function addManualPayment(
	row: AddManualPaymentRow,
	accessToken?: string,
): Promise<AddedManualPayment> {
	const result = await api.post<AddedManualPayment[] | null>(
		`${BASE}/collection/modify/manual-payment/add-payment`,
		[row],
		{ accessToken },
	);
	if (!Array.isArray(result) || result.length === 0) {
		throw new Error("The payment was not recorded.");
	}
	// The saved row — its createdDatetime names the receipt file.
	return result[0];
}

/**
 * Stores a payment's receipt PDF in S3, beside the manual payment page's.
 *
 * POST /api/receipts (this app's own route, not the backend) — it checks the
 * session, type, size and path, then writes to
 * htdocs/manual_payment/{entity}/{dNo}/{fileName}.
 *
 * Throws with the route's reason when the upload is refused or fails.
 */
export async function uploadPaymentReceipt({
	file,
	entity,
	dNo,
	fileName,
}: {
	file: File;
	entity: string;
	dNo: string;
	fileName: string;
}): Promise<void> {
	const form = new FormData();
	form.append("file", file);
	form.append("entity", entity);
	form.append("dNo", dNo);
	form.append("fileName", fileName);

	const response = await fetch("/api/receipts", { method: "POST", body: form });
	if (!response.ok) {
		const body = (await response.json().catch(() => null)) as {
			error?: string;
		} | null;
		throw new Error(body?.error ?? `Receipt upload failed (${response.status})`);
	}
}

/**
 * Saves a case's number list and the remarks on it — the call picker adding
 * an "Other number", deleting one, or noting who a number reaches.
 *
 * POST /service-collection/collection/modify/assign-case/update
 *
 * The stored array is REPLACED, not appended to, so the caller passes the
 * complete list; an empty list clears it. The backend writes it to every case
 * the borrower holds. Shares the endpoint with the Assign Case page but keeps
 * its own narrow request type: features never import from one another.
 *
 * Throws when the save didn't happen. The backend refuses (CASE_NOT_FOUND,
 * INVALID_PHONE_NUMBER …) with HTTP 200 and no details, so success is read
 * from the CASES_UPDATED count it returns rather than from the status code.
 */
export async function saveMobileNumbers(
	{ dNo, entity, mobileNumbers, mobileNumberRemarks }: SaveMobileNumbersRequest,
	accessToken?: string,
): Promise<void> {
	const result = await api.post<{ CASES_UPDATED?: number } | null>(
		`${BASE}/collection/modify/assign-case/update`,
		{
			dNo,
			...(entity && { entity }),
			mobileNumbers,
			...(mobileNumberRemarks && { mobileNumberRemarks }),
		},
		{ accessToken },
	);
	if (typeof result?.CASES_UPDATED !== "number") {
		throw new Error("The numbers were not saved.");
	}
}

/**
 * Sets a case's reason or account type — the two chips by the customer name.
 *
 * POST /service-collection/collection/modify/assign-case/update
 *
 * Shares the endpoint with the Assign Case page but keeps its own narrow
 * request type: features never import from one another. Only the changed field
 * is sent, since omitted fields are left as they are.
 */
export async function saveCaseClassification(
	{ dNo, entity, reason, acctType }: SaveCaseClassificationRequest,
	accessToken?: string,
): Promise<void> {
	await api.post(
		`${BASE}/collection/modify/assign-case/update`,
		{
			dNo,
			...(entity && { entity }),
			...(reason !== undefined && { reason }),
			...(acctType !== undefined && { acctType }),
		},
		{ accessToken },
	);
}

/**
 * Values the two chips offer — reasons and account types.
 *
 * POST /service-collection/collection/query/dashboard/assign-case/options
 *
 * Fetched once with the page rather than per case: the lists are small and the
 * same for every case. COLLECTORS is ignored — reassignment belongs to the
 * Assign Case page.
 */
export async function getCaseClassificationOptions(
	accessToken?: string,
): Promise<CaseClassificationOptions> {
	const result = await api.post<AssignCaseOptionsResponse>(
		`${BASE}/collection/query/assign-case/options`,
		undefined,
		{ accessToken },
	);

	return {
		reasons: toArray(result?.REASONS),
		acctTypes: toArray(result?.ACCT_TYPES),
	};
}

/**
 * What it would cost to settle the case today — the Overview tab.
 *
 * POST /service-collection/collection/query/dashboard/total-settlement
 *
 * Keyed by entity + D_NO, like customer-info. Returns null amounts rather than
 * failing when the case has no settlement figure.
 */
export async function getTotalSettlement(
	{ entity, dNo }: TotalSettlementRequest,
	accessToken?: string,
): Promise<Settlement> {
	const result = await api.post<TotalSettlementResponse>(
		`${BASE}/collection/query/dashboard/total-settlement`,
		{ entity, dNo },
		{ accessToken },
	);

	return {
		amount:
			typeof result?.SETTLEMENT_AMOUNT === "number"
				? result.SETTLEMENT_AMOUNT
				: null,
		deductionMonth: result?.DEDUCTION_MTH || null,
		endMonth: result?.END_MONTH || null,
	};
}

/** A figure the backend sent, or null for a missing or non-numeric one. */
function numberOrNull(value: unknown): number | null {
	return typeof value === "number" ? value : null;
}

/**
 * Figures for the Overview tab's stat cards — outstanding and the
 * manual-payment split.
 *
 * POST /service-collection/collection/query/dashboard/case-outstanding-manual
 * POST /service-collection/collection/query/dashboard/case-settlement-manual
 *
 * The two endpoints cover active and closed cases respectively, so a case is
 * usually found by only one; a miss answers 200 with a *_NOT_FOUND message and
 * no figures, so each result is checked for a number rather than trusted. Both
 * carry the same manual-payment split — whichever answered supplies it. The
 * settlement call is kept for that split on closed cases; its settlement
 * amount isn't shown, as the Settlement Amount box already carries it.
 */
export async function getCaseFigures(
	{ entity, dNo }: TotalSettlementRequest,
	accessToken?: string,
): Promise<CaseFigures> {
	// A failure logs and answers null so the other call still fills its cards.
	const fetchFigures = <T>(endpoint: string, what: string) =>
		api
			.post<T>(
				`${BASE}/collection/query/dashboard/${endpoint}`,
				{ entity, dNo },
				{ accessToken },
			)
			.catch((error) => {
				console.error(`Could not load ${what}`, error);
				return null;
			});

	const [outstanding, settlement] = await Promise.all([
		fetchFigures<CaseOutstandingManualResponse>(
			"case-outstanding-manual",
			"case outstanding",
		),
		fetchFigures<CaseSettlementManualResponse>(
			"case-settlement-manual",
			"case settlement",
		),
	]);

	const manual =
		typeof outstanding?.MANUAL_TOTAL === "number" ? outstanding : settlement;

	return {
		outstanding: numberOrNull(outstanding?.TOTAL_OUTSTANDING_CONFIRMED),
		manualConfirmed: numberOrNull(manual?.MANUAL_CONFIRMED),
		manualPending: numberOrNull(manual?.MANUAL_PENDING),
		manualRejected: numberOrNull(manual?.MANUAL_REJECTED),
		manualTotal: numberOrNull(manual?.MANUAL_TOTAL),
	};
}

/**
 * Address, employment and next-of-kin for a case — the Customer Info tab.
 *
 * POST /service-collection/collection/query/dashboard/customer-info
 *
 * Keyed by entity + D_NO, so it is per case rather than per customer. Replaces
 * the base64 AppSheet form the tab used to decode: this is structured, and
 * populated far more often.
 *
 * Returns [] when the case has none of the three blocks, which the tab renders
 * as its empty state.
 */
export async function getCustomerInfo(
	{ entity, dNo }: CustomerInfoRequest,
	accessToken?: string,
): Promise<CustomerInfoSection[]> {
	const result = await api.post<CustomerInfoResponse>(
		`${BASE}/collection/query/dashboard/customer-info`,
		{ entity, dNo },
		{ accessToken },
	);

	const sections: CustomerInfoSection[] = [];

	const address = result?.ADDRESS;
	if (address) {
		sections.push({
			key: "address",
			title: "Address",
			fields: presentFields([
				["Address", address.ADDRESS],
				["City", address.CITY],
				["Postcode", address.POSTCODE],
				["State", address.STATE],
				["Country", address.COUNTRY],
				["Home Phone", address.HOME_PHONE],
			]),
		});
	}

	const job = result?.EMPLOYMENT;
	if (job) {
		sections.push({
			key: "employment",
			title: "Employment",
			fields: presentFields([
				["Employer", job.EMPLOYER_NAME],
				["Employment Type", job.EMPLOYMENT_TYPE],
				["Job", job.JOB],
				["Job Classification", job.JOB_CLASSIFICATION],
				["Grade", job.GRADE],
				["Jabatan", job.JABATAN],
				["Unit", job.UNIT],
				["Bahagian", job.BAHAGIAN],
				["Office Number", job.OFFICE_NUMBER],
				["Employer Address", job.ADDRESS],
				["City", job.CITY],
				["Postcode", job.POSTCODE],
				["State", job.STATE],
				["Country", job.COUNTRY],
				["Start Date", formatDate(job.EMPLOYMENT_START_DATE)],
				["Length of Service", job.LENGTH_OF_SERVICE],
				["Retirement Age", job.RETIREMENT_AGE],
				["Pencen / KWSP", job.PENCEN_KWSP],
				["Salary", money(job.SALARY)],
				["Existing Deduction", money(job.EXISTING_DEDUCTION)],
				["Additional Income", money(job.ADDITIONAL_INCOME)],
				["Additional Income Source", job.ADDITIONAL_INCOME_SOURCE],
				["Employer Code", job.EMPLOYER_CODE],
				["Employee Code", job.EMPLOYEE_CODE],
			]),
		});
	}

	const waris = result?.WARIS;
	if (waris) {
		sections.push({
			key: "waris",
			title: "Next of Kin",
			fields: presentFields([
				["Name", waris.NAME],
				["NRIC", waris.ID_NUMBER],
				["Relationship", waris.RELATIONSHIP],
				["Mobile Number", waris.MOBILE_NUMBER],
				["Office Number", waris.OFFICE_NUMBER],
				["Email", waris.EMAIL],
				["Employer", waris.EMPLOYER],
				["Job", waris.JOB],
				["Salary", money(waris.SALARY)],
				["Start Date", formatDate(waris.START_WORK_DATE)],
				["Work Duration", waris.WORK_DURATION],
				["Employer Address", waris.EMPLOYER_ADDRESS],
				["City", waris.EMPLOYER_CITY],
				["Postcode", waris.EMPLOYER_POSCODE],
				["State", waris.EMPLOYER_STATE],
			]),
		});
	}

	// A section whose fields are all blank carries nothing — drop it rather than
	// render an empty panel.
	return sections.filter((section) => section.fields.length > 0);
}

/**
 * Keeps only the fields that carry a value.
 *
 * Most of this response is null or "" on any given case, so rendering every
 * label would bury the few real values under a wall of dashes.
 */
function presentFields(
	entries: [string, string | number | null | undefined][],
): DetailField[] {
	return entries
		.filter(([, value]) => value !== null && value !== undefined && value !== "")
		.map(([label, value]) => ({ label, value: String(value) }));
}

/** Ringgit when the value is a usable number, else null so the field is dropped. */
function money(value: number | string | null | undefined): string | null {
	if (value === null || value === undefined || value === "") return null;
	const amount = typeof value === "number" ? value : Number(value);
	return Number.isFinite(amount) ? formatRM(amount) : String(value);
}

/**
 * The activity logged against a case — the Updates & Activity timeline.
 *
 * POST /service-collection/collection/query/dashboard/list-of-remarks
 *
 * The read side of `add-update`: entries saved through the drawer come back
 * here, so the timeline survives a reload. Newest first.
 */
export async function getCaseRemarks(
	rowId: number,
	accessToken?: string,
): Promise<ActivityItem[]> {
	const result = await api.post<GetRemarksResponse>(
		`${BASE}/collection/query/dashboard/list-of-remarks`,
		{ rowId },
		{ accessToken },
	);

	// An empty list serialises as `{}`, not `[]` — the same quirk the spec shows
	// for assign-case/list. Wrapping that in an array would render one phantom
	// entry with no type, note or date, so it is treated as "no remarks".
	const raw = result?.CALL_REMARKS;
	const remarks = Array.isArray(raw) ? raw : [];

	return remarks
		.map((remark, index) => {
			const kind = ACTIVITY_KINDS[remark.type] ?? "note";

			// The one-line summary the timeline renders, in the same order the
			// drawer assembles it for an optimistic entry.
			const parts: string[] = [];
			if (remark.outcome) parts.push(outcomeLabel(remark.outcome));
			// The number the customer was reached on, when the officer noted one.
			if (remark.contact?.trim()) parts.push(`Called ${remark.contact.trim()}`);
			if (typeof remark.amount === "number") parts.push(formatRM(remark.amount));
			if (remark.date) {
				parts.push(`On ${formatRemarkDate(remark.date)}`);
			}
			if (remark.note?.trim()) parts.push(remark.note.trim());

			return {
				// No per-entry id on the wire; `at` is the closest thing to unique,
				// paired with the index for the rare identical timestamp.
				id: `${remark.at}#${index}`,
				kind,
				when: remark.at,
				title: ACTIVITY_TITLES[kind],
				description: parts.join(" · "),
				by: remark.by_name || remark.by || "",
			};
		})
		// Newest first; the endpoint returns them oldest-first.
		.reverse();
}

/** Outcome code → the officer-facing label, falling back to the raw code. */
function outcomeLabel(code: string): string {
	return (
		CALL_OUTCOMES.find((option) => option.code === code)?.label ??
		PAYMENT_OUTCOMES.find((option) => option.code === code)?.label ??
		FOLLOW_UP_OUTCOMES.find((option) => option.code === code)?.label ??
		code
	);
}

/**
 * Every loan the customer holds — the Application History tab.
 *
 * POST /service-loa-angkasa/query/admin/loanlist/{nric}
 *
 * Keyed by NRIC, not by case: the response carries no account number, so these
 * rows span all of the customer's loans rather than the selected case alone.
 * Newest first, matching jpweb's ordering.
 */
export async function getLoanApplications(
	nric: string,
	accessToken?: string,
): Promise<LoanApplicationRow[]> {
	const rows = await api.post<LoanListResponse[]>(
		`${LOANS_BASE}/query/admin/loanlist/${encodeURIComponent(nric)}`,
		undefined,
		{ accessToken },
	);

	return toArray(rows)
		.map((row, index) => ({
			// productId is unique per loan; index guards the rare null.
			id: row.productId ?? `loan-${index}`,
			date: row.referralCode ?? "",
			loanNo: row.keyId ?? "",
			amount: row.loanAmount ?? 0,
			status: row.additionalRemarks ?? "",
			entity: row.lendingEntity ?? "",
			nric: row.userObj?.identificationNumber ?? nric,
			name: row.userObj?.name ?? "",
		}))
		.sort((a, b) => b.date.localeCompare(a.date));
}

/**
 * Every loan the customer holds, with its manual-payment total — the Loan
 * Overview tab.
 *
 * POST /service-dashboard/search/webjp            (loans, filtered by NRIC)
 * POST /collection/query/manual-payment/search    (total per loan, by D_NO)
 *
 * Sorted by loan number ascending, matching jpweb. The payment lookups run in
 * parallel once the loan list is known; one failing leaves that row's total
 * null rather than dropping the loan.
 */
export async function getLoanOverview(
	nric: string,
	accessToken?: string,
): Promise<LoanOverviewEntry[]> {
	const result = await api.post<LoanSearchResponse>(
		`${SEARCH_BASE}/search/webjp`,
		{ filter: [nric] },
		{ accessToken },
	);

	const loans = (result.hits?.hits ?? []).map((entry) => entry._source);

	const entries = await Promise.all(
		loans.map(async (loan) => {
			const total = await api
				.post<ManualPaymentSearchResponse>(
					`${BASE}/collection/query/manual-payment/search`,
					{ entity: loan.source ?? "", dno: loan.loan_id, ic: "", name: "" },
					{ accessToken },
				)
				// `payment?.` — a loan with no manual payments comes back as null
				// rather than a zeroed object, which threw and logged a failure for
				// what is simply "nothing paid yet".
				.then((payment) => payment?.totalAmountPaid ?? null)
				.catch((error) => {
					console.error(`Manual payment lookup failed for ${loan.loan_id}`, error);
					return null;
				});

			return {
				dno: loan.loan_id,
				loanNo: loan.key_id ?? "",
				blCode: loan.channel ?? "",
				entity: loan.source ?? "",
				loanAmount: loan.offered_amount ?? loan.loan_amount ?? 0,
				disbursedDate: formatDate(loan.disbursed_date),
				startDate: formatDate(loan.repayment_start_date),
				endDate: formatDate(loan.repayment_end_date),
				tenure: loan.offered_tenure,
				status: loan.status ?? "",
				totalManualPayment: total,
			};
		}),
	);

	return entries.sort((a, b) => a.loanNo.localeCompare(b.loanNo, undefined, { numeric: true }));
}

/**
 * Installment schedule for one loan — the panel under a clicked DNo.
 *
 * POST /service-loa-angkasa/disb/query/admin/schedule/{dno}?blCode={blCode}
 *
 * Takes the D_NO directly, unlike `details/` which needs a productId. Returns
 * one row per installment — 120 for a 120-month loan.
 */
export async function getAmortisationSchedule(
	dno: string,
	blCode: string,
	accessToken?: string,
): Promise<AmortisationRowLive[]> {
	const rows = await api.post<AmortisationScheduleResponse[]>(
		`${LOANS_BASE}/disb/query/admin/schedule/${encodeURIComponent(dno)}?blCode=${encodeURIComponent(blCode)}`,
		undefined,
		{ accessToken },
	);

	return toArray(rows).map((row) => ({
		no: row.installmentNumb,
		date: formatEpoch(row.instDate),
		openingPrincipal: row.openingOsPrincipal ?? 0,
		monthlyInstallment: row.monthlyInst ?? 0,
		interest: row.interest ?? 0,
		principal: row.principal ?? 0,
		closingPrincipal: row.closingOsPrincipal ?? 0,
		cumulativeInterest: row.cumulativeInterest ?? 0,
	}));
}

/** Epoch milliseconds → "10 Nov 2020". `submissionDate` uses this, not ISO. */
function formatEpoch(value: number | null): string {
	if (value === null) return "";
	const date = new Date(value);
	if (Number.isNaN(date.getTime())) return "";
	return date.toLocaleDateString("en-MY", {
		day: "numeric",
		month: "short",
		year: "numeric",
	});
}

/** Renders a value, or an em dash when the backend has nothing. */
function orDash(value: string | number | null | undefined): string {
	if (value === null || value === undefined || value === "") return "—";
	return String(value);
}

/** Joins the address parts that are actually filled in. */
function joinAddress(
	parts: (string | null | undefined)[],
): string {
	return parts.map((part) => part?.trim()).filter(Boolean).join(", ");
}

/**
 * Keys carrying no display value: AppSheet's own save flags and the page
 * markers themselves. Mirrors jpweb's exclusion list.
 */
const CUSTOMER_INFO_SKIP = new Set([
	"SAVE1",
	"SAVE2",
	"SAVE3",
	"SAVE4",
	"SAVE5",
	"SAVE6",
	"PAGE 1",
	"PAGE 2",
	"PAGE 3",
	"PAGE 4",
	"PAGE 5",
	"PAGE 6",
	"PAGE 7",
]);

/** Page marker → section heading. Page 6 is unused in jpweb, so it is dropped. */
const CUSTOMER_INFO_PAGES: Record<string, string> = {
	"PAGE 1": "Borrower Info",
	"PAGE 2": "Employment Info",
	"PAGE 3": "Loan Info",
	"PAGE 4": "Additional Borrower Info",
	"PAGE 5": "Inheritance Info",
	"PAGE 7": "Bank Info & Remarks",
};

/**
 * Decodes `details.otherInformation` into the Customer Info sections.
 *
 * The field is base64-encoded JSON holding ~107 flat keys in page order; a
 * `"PAGE n"` key marks the start of each section. Returns an empty array when
 * the field is null, which is the common case.
 */
function decodeCustomerInfo(encoded: string | null): CustomerInfoSection[] {
	if (!encoded) return [];

	let form: Record<string, unknown>;
	try {
		form = JSON.parse(atob(encoded)) as Record<string, unknown>;
	} catch (error) {
		console.error("Could not decode otherInformation", error);
		return [];
	}

	const sections: CustomerInfoSection[] = [];
	let current: CustomerInfoSection | null = null;

	// Key order carries the structure — a PAGE marker opens the section that the
	// following keys belong to.
	for (const [key, value] of Object.entries(form)) {
		const heading = CUSTOMER_INFO_PAGES[key];
		if (heading) {
			current = { key, title: heading, fields: [] };
			sections.push(current);
			continue;
		}

		// "PAGE 6" opens no section, so skip its keys rather than leaking them
		// into the previous one.
		if (key === "PAGE 6") {
			current = null;
			continue;
		}

		// `%`-suffixed keys are AppSheet progress metadata, not form fields.
		if (!current || CUSTOMER_INFO_SKIP.has(key) || key.includes("%")) continue;

		const text = value === null || value === undefined ? "" : String(value);
		if (!text.trim()) continue;

		current.fields.push({ label: key, value: text });
	}

	return sections.filter((section) => section.fields.length > 0);
}

/**
 * Full detail for one loan — the four Application History sections.
 *
 * POST /service-loa-angkasa/query/admin/details/{productId}
 *
 * Keyed by `productId` from loanlist; passing a D_NO returns INVALID_LOAN_ID.
 * Returns null when the backend rejects the id, so the caller can fall back.
 *
 * Fields with no source in this response (stamp duty, IT fees, net transfer)
 * are omitted rather than shown blank.
 */
export async function getLoanDetailSections(
	productId: string,
	accessToken?: string,
): Promise<LoanDetailSectionData | null> {
	const rows = await api.post<LoanDetailsResponse[] | null>(
		`${LOANS_BASE}/query/admin/details/${encodeURIComponent(productId)}`,
		undefined,
		{ accessToken },
	);

	// An unknown id yields INVALID_LOAN_ID with no responseDetails array.
	const loan = Array.isArray(rows) ? rows[0] : null;
	if (!loan) return null;

	const user = loan.userAngkasa;
	const home = loan.userAddressAngkasa;
	const job = loan.usrEmplyAngkasa;

	const requestInfo: DetailField[] = [
		{ label: "Applied Date", value: orDash(formatEpoch(loan.submissionDate)) },
		{ label: "Agent Code", value: orDash(loan.referralCode) },
		{
			label: "Applied Amount",
			value: loan.loanAmount === null ? "—" : formatRM(loan.loanAmount),
		},
		{
			label: "Applied Tenure",
			value: loan.tenure === null ? "—" : `${loan.tenure} months`,
		},
		{ label: "Purpose", value: orDash(loan.purpose) },
		{ label: "Status", value: orDash(loan.status) },
	];

	const approvedLoan: DetailField[] = [
		{
			label: "Offered Loan Amount",
			value: loan.offeredAmount === null ? "—" : formatRM(loan.offeredAmount),
		},
		{
			label: "Offered Rate",
			value:
				loan.offeredRates === null
					? "—"
					: `${(loan.offeredRates * 100).toFixed(2)}%`,
		},
		{
			label: "Offered Tenure",
			value:
				loan.offeredTenure === null ? "—" : `${loan.offeredTenure} months`,
		},
		{
			label: "Monthly Installment",
			value:
				loan.monthlyRepaymentAmt === null
					? "—"
					: formatRM(loan.monthlyRepaymentAmt),
		},
		{
			label: "Processing Fees",
			value:
				loan.processingFees === null ? "—" : formatRM(loan.processingFees),
		},
		{
			label: "Admin Fees",
			value: loan.adminFees === null ? "—" : formatRM(loan.adminFees),
		},
		{
			label: "Disbursed Amount",
			value:
				loan.disbursedAmount === null ? "—" : formatRM(loan.disbursedAmount),
		},
		{ label: "Disbursed Date", value: orDash(formatDate(loan.disbursedDate)) },
	];

	const borrower: DetailField[] = [
		{ label: "Name", value: orDash(user?.name) },
		{ label: "New I/C No", value: orDash(user?.identificationNumber) },
		{ label: "Mobile No", value: orDash(user?.mobileNumber) },
		{ label: "Email", value: orDash(user?.existingEmail) },
		{
			label: "Residential Address",
			value: orDash(joinAddress([home?.address, home?.city, home?.state])),
		},
		{ label: "Postal Code", value: orDash(home?.postcode) },
	];

	const employment: DetailField[] = [
		{ label: "Employer Name", value: orDash(job?.employerName) },
		{ label: "Job Title", value: orDash(job?.typeOfBusiness) },
		{ label: "Grade", value: orDash(job?.grade) },
		{
			label: "Employment Start",
			value: orDash(formatDate(job?.emplyStDate ?? null)),
		},
		{
			label: "Length of Service",
			value: orDash(job?.lengthOfService),
		},
		{
			label: "Salary",
			value: job?.salary === null || job?.salary === undefined ? "—" : formatRM(job.salary),
		},
		{
			label: "Existing Deduction",
			value:
				job?.existingDeduction === null || job?.existingDeduction === undefined
					? "—"
					: formatRM(job.existingDeduction),
		},
		{
			label: "Retirement Age",
			value: orDash(job?.retirementAge),
		},
		{
			label: "Employer Address",
			value: orDash(joinAddress([job?.address, job?.city, job?.state])),
		},
	];

	return {
		requestInfo,
		approvedLoan,
		borrower,
		employment,
		customerInfo: decodeCustomerInfo(loan.otherInformation),
	};
}

/** "2020-11-10T16:00:00.000Z" → "10 Nov 2020"; empty string when absent. */
function formatDate(iso: string | null): string {
	if (!iso) return "";
	const date = new Date(iso);
	if (Number.isNaN(date.getTime())) return "";
	return date.toLocaleDateString("en-MY", {
		day: "numeric",
		month: "short",
		year: "numeric",
	});
}

/** Joins the address parts the index actually filled in. */
function formatAddress(address: LoanSearchSource["address"]): string {
	if (!address) return "";
	return [address.ADDRESS, address.POSTCODE, address.CITY, address.STATE]
		.map((part) => part?.trim())
		.filter(Boolean)
		.join(", ");
}

/**
 * The loan behind one case, for the detail header and Overview tab.
 *
 * POST /service-dashboard/search/webjp
 *
 * Filters by NRIC — a D_NO filter matches loosely and returns ~100 unrelated
 * loans — then picks the hit whose `loan_id` is the case's D_NO. Returns null
 * when the customer has no loan under that D_NO.
 */
export async function getCaseDetail(
	nric: string,
	accountNo: string,
	accessToken?: string,
): Promise<CaseDetail | null> {
	const result = await api.post<LoanSearchResponse>(
		`${SEARCH_BASE}/search/webjp`,
		{ filter: [nric] },
		{ accessToken },
	);

	const hit = result.hits?.hits?.find(
		(entry) => entry._source.loan_id === accountNo,
	);
	if (!hit) return null;

	const loan = hit._source;
	return {
		accountNo: loan.loan_id,
		name: loan.userAngkasa?.name ?? "",
		nric: loan.userAngkasa?.identificationNumber ?? nric,
		phone: loan.userAngkasa?.mobileNumber ?? "",
		email: loan.userAngkasa?.existingEmail ?? null,
		address: formatAddress(loan.address),
		status: loan.status ?? "",
		entity: loan.source ?? "",
		loanAmount: loan.loan_amount ?? loan.offered_amount ?? 0,
		disbursedAmount: loan.disbursed_amount ?? 0,
		monthlyRepayment: loan.mth_repayment ?? 0,
		// The index stores a fraction (0.0999); the UI shows a percentage.
		interestRate:
			loan.offered_rates === null ? null : loan.offered_rates * 100,
		tenureMonths: loan.offered_tenure,
		blCode: loan.channel ?? "",
		disbursedDate: formatDate(loan.disbursed_date),
		repaymentStartDate: formatDate(loan.repayment_start_date),
		repaymentEndDate: formatDate(loan.repayment_end_date),
		remarks: loan.policy_01 ?? loan.additional_remarks ?? "",
	};
}
