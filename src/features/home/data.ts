/**
 * Mock data + formatters for the collections / debt-recovery dashboard.
 * Swap the arrays below for an API later; keep the shapes.
 */

/** Malaysian Ringgit, e.g. "RM 12,450.00". */
export function formatRM(value: number): string {
	return `RM ${new Intl.NumberFormat("en-MY", {
		minimumFractionDigits: 2,
		maximumFractionDigits: 2,
	}).format(value)}`;
}

/**
 * Compact Ringgit for headline figures: "RM 3.98M", "RM 384.65K", "RM 0.00".
 *
 * Full precision is kept by `formatRM` for tables and detail rows — this is for
 * stat cards, where an exact sen figure costs width without adding meaning.
 */
export function formatCompactRM(value: number): string {
	const abs = Math.abs(value);
	if (abs >= 1_000_000) return `RM ${(value / 1_000_000).toFixed(2)}M`;
	if (abs >= 1_000) return `RM ${(value / 1_000).toFixed(2)}K`;
	return formatRM(value);
}

/** Initials for an avatar fallback, e.g. "Mohd Azlan Bin Ahmad" -> "MA". */
export function initials(name: string): string {
	const parts = name.trim().split(/\s+/);
	const first = parts[0]?.[0] ?? "";
	const second = parts[1]?.[0] ?? "";
	return (first + second).toUpperCase();
}

export type AccountStatus = "Active" | "Closed" | "Legal";

export type AccountSummaryRow = {
	label: string;
	value: string;
	/** Render the value with the destructive/overdue accent. */
	overdue?: boolean;
};

export type ActivityKind =
	| "call"
	| "promise"
	| "payment"
	| "note"
	| "remark";

export type ActivityItem = {
	id: string;
	kind: ActivityKind;
	when: string;
	title: string;
	description: string;
	by: string;
};

export type LoanStatus = "DISBURSED" | "APPROVED" | "PENDING" | "REJECTED";

export type LoanApplication = {
	id: string;
	submissionDate: string;
	disbursedDate: string;
	loanAmount: number;
	status: LoanStatus;
	entity: string;
};

export type LoanField = {
	label: string;
	value: string;
	/** Span the full row width (e.g. long addresses / purpose). */
	wide?: boolean;
};

export type LoanFieldGroup = {
	title: string;
	/** Optional accent for the section header bar. */
	tone?: "default" | "emerald";
	fields: LoanField[];
};

/** One row in the amortisation Details table. Values are display-ready strings. */
export type AmortisationRow = {
	no: number;
	date: string;
	openingPrincipal: string;
	monthlyInstalment: string;
	interest: string;
	principal: string;
	closingPrincipal: string;
	outstandingInterest: string;
	cumulativeInterest: string;
};

/** A single loan in the Loan Overview table, with its amortisation schedule. */
export type LoanOverviewRow = {
	dno: string;
	loanNo: number;
	blCode: string;
	loanAmount: number;
	disbursedDate: string;
	startDate: string;
	endDate: string;
	tenure: number;
	totalManualPayment: string;
	loanStatus: string;
	/** Summary shown above the amortisation Details table. */
	source: string;
	totalInterest: string;
	monthlyInstalment: string;
	/** Total installments for this loan (drives the count badge). */
	totalInstalments: number;
	/** Sample of the amortisation schedule (first N rows). */
	amortisation: AmortisationRow[];
};

export type Account = {
	id: string;
	name: string;
	accountNo: string;
	nric: string;
	phone: string;
	email: string;
	address: string;
	status: AccountStatus;
	outstanding: number;
	totalSettled: number;
	lastPayment: number;
	lastPaymentDate: string;
	nextPromise: number;
	nextPromiseDate: string;
	remark: string;
	remarkFollowUp: string;
	remarked: boolean;
	lastActivityLabel: string;
	summary: AccountSummaryRow[];
	activity: ActivityItem[];
	loanApplications: LoanApplication[];
	loanDetailSections: LoanFieldGroup[];
	loanOverview: LoanOverviewRow[];
	customerInfoSections: LoanFieldGroup[];
};

/**
 * Wire shape of /service-collection/collection/query/dashboard/total-cases.
 *
 * Totals for the whole caseload, plus a per-officer breakdown. The Total
 * Assigned card reads the two top-level figures; `list-of-cases` returns the
 * individual rows.
 *
 * SCREAMING_SNAKE mirrors the database columns the backend returns verbatim.
 * api.ts maps it to AssignedTotals so the casing never reaches components.
 */
export type TotalCasesResponse = {
	/** Assigned accounts across every officer the caller can see. */
	TOTAL_ACCOUNTS: number;
	/** Distinct customers behind those accounts — one person can hold several. */
	UNIQUE_IC: number;
	/** Per-officer split. Unused: the card shows the totals above. */
	BY_COLLECTOR?: {
		OFFICER_ID: string | null;
		TOTAL_ACCOUNTS: number;
		UNIQUE_IC: number;
	}[];
};

/** View shape of the above — what components consume. */
export type AssignedTotals = {
	accounts: number;
	uniqueIc: number;
};

/**
 * One labelled figure inside a stat card.
 *
 * A card normally shows a single headline number; a card given `parts` shows
 * these side by side with a divider instead — for figures that only mean
 * something together, like accounts against the distinct customers holding
 * them.
 */
export type StatPart = {
	label: string;
	value: string;
};

/**
 * Wire shape of /service-collection/collection/query/dashboard/total-outstanding.
 *
 * `CASES_WITH_OUTSTANDING` counts only cases carrying a balance, so it runs
 * higher than the assigned-case count from total-cases (1067 vs 1011).
 */
export type TotalOutstandingResponse = {
	OFFICER_ID: string;
	CASES_WITH_OUTSTANDING: number;
	TOTAL_OUTSTANDING: number;
};

/** View shape of the above — what components consume. */
export type OfficerOutstanding = {
	officerId: string;
	casesWithOutstanding: number;
	totalOutstanding: number;
};

/**
 * Wire shape of /service-collection/collection/query/dashboard/cases-by-collector.
 *
 * One row per assigned case. Carries no outstanding balance — the list omits
 * that figure until an endpoint provides it.
 */
export type CasesByCollectorResponse = {
	OFFICER_ID: string;
	/** Collector's display name; null when collector_user has no match. */
	OFFICER_NAME?: string | null;
	ENTITY: string;
	/** Account number. */
	D_NO: string;
	/** Customer NRIC. Was `ID_NUMBER` before the list-of-cases rename. */
	NRIC: string;
	CUST_NAME: string;
	/** Month the debt began ageing, "YYYY-MM". */
	AGING_MTH_START: string;
	/** Empty string when the case has never been called. */
	RECENT_CALL_OUTCOME: string;
	/** Dropped from the paged response; kept optional for older payloads. */
	RECENT_CALL_OUTCOME_DESC?: string | null;
	UPDATED_DATETIME: string;
	/** Primary key of the collection row — what every write is addressed by. */
	ROW_ID?: number;
	/** Outstanding balance for the case. */
	OUTSTANDING?: number | null;
	/** Short remark code, e.g. "PROMISE". Empty or null when none. */
	CALL_REMARKS?: string | null;
	/** Why the account fell into collections, e.g. "RESIGNED". */
	OCCPN_GROUP?: string | null;
	/** How it is failing, e.g. "STOP PAYMENT". */
	ACCT_TYPE?: string | null;
	/**
	 * Numbers on record for the case — the call picker's list.
	 *
	 * Optional because the paged response did not carry it at the time of
	 * writing; read defensively so the picker fills in as soon as the backend
	 * returns it. Accepts a bare string too, in case it lands unwrapped.
	 */
	MOBILE_NUMBER?: string[] | string | null;
	/** The loan's channel, from the entity's loan table; null when none matches. */
	BLCODE?: string | null;
	/** The borrower's latest generated settlement; null when none generated. */
	SETTLEMENT_AMOUNT?: number | null;
	/** The loan's disbursement date, "YYYY-MM-DD"; null when no loan matches. */
	DISBURSED_DATE?: string | null;
	/** The borrower's home address in one line; null when none is on record. */
	FULL_ADDRESS?: string | null;
	/** The loan's amount (offered_amount), from the entity's loan table; null when none matches. */
	LOAN_AMOUNT?: number | null;
	/** When the case was assigned to its officer, local time; null when never. */
	ASSIGNED_DATETIME?: string | null;
	/**
	 * Remarks on MOBILE_NUMBER's numbers, by number — "Customer", "Majikan …".
	 * Accepts the JSON as a string too, in case it arrives unparsed.
	 */
	MOBILE_NUMBER_REMARKS?: NumberRemarks | string | null;
};

/**
 * What a collector noted against each number, keyed by the number: who
 * answers it — "Customer", "Reference", "Majikan - Jabatan Imigresen …".
 * Numbers without a remark are simply absent.
 */
export type NumberRemarks = Record<string, string>;

/**
 * Rows per page in the accounts list.
 *
 * Client-side: `list-of-cases` returns every assigned case in one response, so
 * the list paginates in memory rather than per request.
 */
export const CASES_PAGE_SIZE = 50;

// No ListOfCasesRequest: the endpoint takes no body and no paging parameters —
// it returns every assigned case, and the list pages and searches in memory.

/**
 * "2026-09-22T10:08:52" → "Today 10:08 AM", "Yesterday 4:30 PM", or
 * "22 Sep 2026, 10:08 AM" for anything older — the time is always shown.
 *
 * Relative to the *viewer's* today, so this must only run on the client — a
 * server render would bake in the server's date and mismatch on hydration.
 * Returns "" for a blank or unparseable value so the caller can omit the line.
 */
export function formatUpdatedAt(value: string): string {
	if (!value) return "";

	// The API sends local time with no zone; `new Date` reads a bare
	// "YYYY-MM-DDTHH:mm:ss" as local, which is what we want. get-remarks
	// separates with a space, which Safari rejects — normalise to a T.
	const date = new Date(value.replace(" ", "T"));
	if (Number.isNaN(date.getTime())) return "";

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

	const day = date.toLocaleDateString("en-MY", {
		day: "numeric",
		month: "short",
		year: "numeric",
	});
	return `${day}, ${time}`;
}

/**
 * A remark's promise / payment / follow-up date, "2026-10-01" → "1 Oct 2026".
 *
 * Date-only on the wire, so there is no time to show. Parsed as a local
 * calendar date rather than via `new Date("2026-10-01")`, which reads it as UTC
 * midnight and can land on the previous day. Returns the raw value if it
 * isn't a plain date.
 */
export function formatRemarkDate(value: string): string {
	const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
	if (!match) return value;
	const [, year, month, day] = match.map(Number);
	return new Date(year, month - 1, day).toLocaleDateString("en-MY", {
		day: "numeric",
		month: "short",
		year: "numeric",
	});
}

/**
 * Paged response of `list-of-cases`.
 *
 * Rows come wrapped with the paging figures, so the client can render a page
 * count without fetching every page.
 */
export type ListOfCasesResponse = {
	PAGE: number;
	PAGE_SIZE: number;
	/** Total matching cases across all pages. */
	TOTAL_ROWS: number;
	TOTAL_PAGES: number;
	ROWS: CasesByCollectorResponse[];
};

/**
 * Filters for list-of-cases/page, in the backend's raw values. A key left out
 * doesn't filter; a key set to null asks for the cases where it is blank — the
 * panel's "(None)", "Not touch yet" or "Unassigned".
 */
export type CasePageFilters = {
	officer?: string | null;
	remark?: string | null;
	callOutcome?: string | null;
	reason?: string | null;
	entity?: string | null;
	agingStart?: string | null;
	blCode?: string | null;
	/** min inclusive, max exclusive and optional; `blank` asks for no figure. */
	outstanding?: MoneyRange;
	settlement?: MoneyRange;
};

export type MoneyRange = { min: number; max?: number } | { blank: true };

/** Body of /collection/query/dashboard/list-of-cases/page. */
export type CasePageRequest = {
	page: number;
	size: number;
	search?: string;
	filters?: CasePageFilters;
	/** `key` is a Home (Temp) table column key. */
	sort?: { key: string; direction: "asc" | "desc" };
	/**
	 * New Case: only cases assigned at or after this local time,
	 * "YYYY-MM-DD HH:mm:ss".
	 */
	assignedFrom?: string;
};

/**
 * Builds a list-of-cases/page request with its fields in one fixed order and
 * empty ones left out — so the request the server loads first and the one
 * the browser builds compare equal, and the first page isn't fetched twice.
 */
export function casePageRequest(parts: {
	page: number;
	search?: string;
	filters?: CasePageFilters;
	sort?: { key: string; direction: "asc" | "desc" } | null;
	assignedFrom?: string | null;
}): CasePageRequest {
	return {
		page: parts.page,
		size: CASES_PAGE_SIZE,
		...(parts.search && { search: parts.search }),
		...(parts.filters && Object.keys(parts.filters).length > 0 && { filters: parts.filters }),
		...(parts.sort && { sort: { key: parts.sort.key, direction: parts.sort.direction } }),
		...(parts.assignedFrom && { assignedFrom: parts.assignedFrom }),
	};
}

/**
 * New Case's window, as its toolbar offers it — by calendar date, so "Today"
 * is since midnight and "Last 7 days" spans seven dates.
 */
export const NEW_CASE_RANGES = [
	{ key: "1", label: "Today", days: 1 },
	{ key: "7", label: "Last 7 days", days: 7 },
	{ key: "30", label: "Last 30 days", days: 30 },
	{ key: "90", label: "Last 90 days", days: 90 },
	{ key: "all", label: "All time", days: null },
] as const;

export type NewCaseRangeKey = (typeof NEW_CASE_RANGES)[number]["key"];

/** New Case opens on what has landed today. */
export const DEFAULT_NEW_CASE_RANGE: NewCaseRangeKey = "1";

/** New Case's default order: the newest assignment first. */
export const NEWEST_ASSIGNED = { key: "assignedAt", direction: "desc" } as const;

/**
 * The start of a New Case window, "YYYY-MM-DD 00:00:00" in Malaysian time —
 * midnight `days - 1` days before today; null for "All time".
 */
export function assignedFromFor(days: number | null, now: Date = new Date()): string | null {
	if (days === null) return null;
	// Shifted so the UTC getters read as Malaysian time, wherever this runs.
	const local = new Date(now.getTime() + 8 * 60 * 60 * 1000);
	local.setUTCDate(local.getUTCDate() - (days - 1));
	return `${local.toISOString().slice(0, 10)} 00:00:00`;
}

/** Response of list-of-cases/page: one page of list-of-cases' rows. */
export type CasePageResponse = {
	ROWS?: CasesByCollectorResponse[] | CasesByCollectorResponse;
	/** Cases matching, across every page. */
	TOTAL?: number;
	/** True when the request needed every case's looked-up figures (slower). */
	FULL_SCAN?: boolean;
};

/** One page of cases, as Home (Temp) renders it. */
export type CasePage = {
	cases: AssignedCase[];
	total: number;
};

type FacetValueResponse = { VALUE: string | null; CASES: number };

/** Response of list-of-cases/facets — the filter panel's options. */
export type CaseFacetsResponse = {
	/** Every case in the caller's scope. */
	TOTAL?: number;
	OFFICERS?: { OFFICER_ID: string | null; OFFICER_NAME: string | null; CASES: number }[];
	remark?: FacetValueResponse[];
	callOutcome?: FacetValueResponse[];
	reason?: FacetValueResponse[];
	entity?: FacetValueResponse[];
	agingStart?: FacetValueResponse[];
	blCode?: FacetValueResponse[];
};

/** The facet keys that are plain values. */
export type CaseFacetKey = "remark" | "callOutcome" | "reason" | "entity" | "agingStart" | "blCode";

/** Every value each filter can take over the caller's caseload; null = blank. */
export type CaseFacets = {
	total: number;
	officers: { id: string | null; name: string | null }[];
	values: Record<CaseFacetKey, (string | null)[]>;
};

/**
 * Wire shape of /service-loa-angkasa/query/admin/loanlist/{nric}.
 *
 * Every loan the customer holds. Carries no account number, so a row cannot be
 * tied back to a specific case — which is why this feeds Application History
 * (all loans) rather than the per-case Overview.
 */
export type LoanListResponse = {
	loanAmount: number | null;
	/** Disbursement date, "YYYY-MM-DD". */
	referralCode: string | null;
	/** Loan number. */
	keyId: string | null;
	/** Status, e.g. "DISBURSED". */
	additionalRemarks: string | null;
	lendingEntity: string | null;
	tenure: number | null;
	productId: string | null;
	userObj: {
		name: string | null;
		identificationNumber: string | null;
		mobileNumber: string | null;
	} | null;
};

/** One Application History row. */
export type LoanApplicationRow = {
	/** `productId` — unique per loan, used as the React key. */
	id: string;
	date: string;
	loanNo: string;
	amount: number;
	status: string;
	entity: string;
	nric: string;
	name: string;
};

/**
 * Request for /service-collection/collection/query/manual-payment/search.
 *
 * `dno` scopes the result to one loan; `ic` and `name` are sent empty.
 */
export type ManualPaymentSearchRequest = {
	entity: string;
	dno: string;
	ic: string;
	name: string;
};

/**
 * Manual payments recorded against one loan.
 *
 * The whole payload is null — not an empty object — when the loan has never
 * been paid manually, so callers must optional-chain into it.
 */
export type ManualPaymentSearchResponse = {
	records: { rowId: number; dno: string; amountPaid: number }[];
	/** Sum across `records`, already scoped to the requested dno. */
	totalAmountPaid: number | null;
} | null;

/**
 * Wire shape of /service-loa-angkasa/disb/query/admin/schedule/{dno}?blCode=.
 *
 * One row per installment — 120 rows for a 120-month loan. Unlike the other
 * loan endpoints this one takes the D_NO directly, not a productId.
 */
export type AmortisationScheduleResponse = {
	installmentNumb: number;
	/** Epoch milliseconds. */
	instDate: number | null;
	openingOsPrincipal: number | null;
	monthlyInst: number | null;
	interest: number | null;
	principal: number | null;
	closingOsPrincipal: number | null;
	osInterest: number | null;
	cumulativeInterest: number | null;
};

/** One installment row, formatted for display. */
export type AmortisationRowLive = {
	/** Installment number — unique within a schedule. */
	no: number;
	date: string;
	openingPrincipal: number;
	monthlyInstallment: number;
	interest: number;
	principal: number;
	closingPrincipal: number;
	cumulativeInterest: number;
};

/** One row of the Loan Overview tab — a loan the customer holds. */
export type LoanOverviewEntry = {
	/** D_NO, unique per loan. */
	dno: string;
	loanNo: string;
	blCode: string;
	entity: string;
	loanAmount: number;
	disbursedDate: string;
	startDate: string;
	endDate: string;
	tenure: number | null;
	status: string;
	/** Null while loading or if the payment lookup failed. */
	totalManualPayment: number | null;
};

/**
 * Wire shape of /service-loa-angkasa/query/admin/details/{productId}.
 *
 * Keyed by `productId` from loanlist — a D_NO is rejected with
 * `INVALID_LOAN_ID`. Richest of the three loan sources: it alone carries
 * tenure, purpose, salary and the borrower's residential address.
 *
 * Note the mixed date formats: `submissionDate` is epoch milliseconds while
 * `disbursedDate` is an ISO string, in the same response.
 */
export type LoanDetailsResponse = {
	loanId: string | null;
	/** Epoch milliseconds. */
	submissionDate: number | null;
	/** Agent code, e.g. "S2" — not a date, unlike loanlist's field of this name. */
	referralCode: string | null;
	loanAmount: number | null;
	tenure: number | null;
	purpose: string | null;
	status: string | null;
	offeredAmount: number | null;
	/** Fraction, e.g. 0.0999. */
	offeredRates: number | null;
	offeredTenure: number | null;
	monthlyRepaymentAmt: number | null;
	processingFees: number | null;
	adminFees: number | null;
	collectionFees: number | null;
	disbursedAmount: number | null;
	/** ISO string. */
	disbursedDate: string | null;
	rpymyStDt: string | null;
	rpymyEndDt: string | null;
	userAngkasa: {
		name: string | null;
		identificationNumber: string | null;
		mobileNumber: string | null;
		existingEmail: string | null;
		gender: string | null;
	} | null;
	/** The borrower's home address — distinct from the employer's. */
	userAddressAngkasa: {
		address: string | null;
		city: string | null;
		state: string | null;
		postcode: string | null;
		country: string | null;
	} | null;
	/**
	 * Base64-encoded JSON of the AppSheet application form, or null.
	 * Decoded by `decodeCustomerInfo` into the Customer Info tab's sections.
	 */
	otherInformation: string | null;
	usrEmplyAngkasa: {
		employerName: string | null;
		/** Job title, despite the name. */
		typeOfBusiness: string | null;
		lengthOfService: string | null;
		address: string | null;
		city: string | null;
		state: string | null;
		postcode: string | null;
		/** ISO string. */
		emplyStDate: string | null;
		retirementAge: number | null;
		salary: number | null;
		existingDeduction: number | null;
		grade: string | null;
	} | null;
};

/**
 * One Customer Info section, decoded from `details.otherInformation`.
 *
 * That field is base64-encoded JSON holding ~107 flat keys from the AppSheet
 * application form, split into pages by `"PAGE 1"`…`"PAGE 7"` marker keys.
 * Null on most loans — 1 of 11 sampled had content.
 */
export type CustomerInfoSection = {
	key: string;
	title: string;
	fields: DetailField[];
};

/** A labelled field in one of the detail sections. */
export type DetailField = {
	label: string;
	value: string;
};

/** The four Application History sections, each already formatted for display. */
export type LoanDetailSectionData = {
	requestInfo: DetailField[];
	approvedLoan: DetailField[];
	borrower: DetailField[];
	employment: DetailField[];
	/** Customer Info tab — empty when the loan has no AppSheet form attached. */
	customerInfo: CustomerInfoSection[];
};

/**
 * Request for /service-dashboard/search/webjp.
 *
 * `filter` holds the customer's NRIC. Filtering by D_NO instead returns ~100
 * loose matches, so callers filter by NRIC and pick the loan whose `loan_id`
 * equals the case's D_NO.
 */
export type LoanSearchRequest = {
	filter: string[];
};

/** The subset of an Elasticsearch loan hit that the detail view reads. */
export type LoanSearchSource = {
	/** Equals the case's D_NO. */
	loan_id: string;
	key_id: string;
	/** Lending entity, e.g. "JP". */
	source: string | null;
	/** BL code. */
	channel: string | null;
	status: string | null;
	loan_amount: number | null;
	offered_amount: number | null;
	disbursed_amount: number | null;
	/** Fraction, e.g. 0.0999 for 9.99%. */
	offered_rates: number | null;
	offered_tenure: number | null;
	mth_repayment: number | null;
	disbursed_date: string | null;
	repayment_start_date: string | null;
	repayment_end_date: string | null;
	settlement_date: string | null;
	additional_remarks: string | null;
	/** Free-text remarks; sometimes carries payment totals. */
	policy_01: string | null;
	userAngkasa: {
		name: string | null;
		mobileNumber: string | null;
		identificationNumber: string | null;
		existingEmail: string | null;
	} | null;
	address: {
		ADDRESS: string | null;
		CITY: string | null;
		STATE: string | null;
		POSTCODE: string | null;
	} | null;
};

/** Elasticsearch envelope returned by /search/webjp. */
export type LoanSearchResponse = {
	hits: {
		total: { value: number };
		hits: { _source: LoanSearchSource }[];
	};
};

/**
 * One case's loan, as the detail header and Overview tab render it.
 *
 * Money figures the search index doesn't carry (outstanding, settled, last
 * payment, next promise) are deliberately absent — the view shows zero for
 * those until an endpoint provides them.
 */
export type CaseDetail = {
	/** D_NO. */
	accountNo: string;
	name: string;
	nric: string;
	phone: string;
	/** Null when the index has no email — it currently never does. */
	email: string | null;
	address: string;
	/** Raw status, e.g. "STOP PAYMENT - RETIRED". */
	status: string;
	entity: string;
	loanAmount: number;
	disbursedAmount: number;
	monthlyRepayment: number;
	/** Already a percentage, e.g. 9.99. */
	interestRate: number | null;
	tenureMonths: number | null;
	blCode: string;
	disbursedDate: string;
	repaymentStartDate: string;
	repaymentEndDate: string;
	remarks: string;
};

/**
 * A case as the accounts list renders it.
 *
 * Deliberately narrower than `Account`: that type also covers the detail pane,
 * which this endpoint doesn't populate.
 */
export type AssignedCase = {
	/**
	 * `ROW_ID` as a string — unique, unlike D_NO, which repeats across rows.
	 * Falls back to `D_NO#index` only on a payload without ROW_ID.
	 */
	id: string;
	name: string;
	accountNo: string;
	nric: string;
	entity: string;
	/** The loan's channel; null when none was found. */
	blCode: string | null;
	/** Collector the case is assigned to; "" when unassigned. */
	officerId: string;
	/** Their name, else their id — what the Officer filter offers. */
	officerName: string;
	/** Pre-formatted, e.g. "Ageing since Dec 2021". */
	agingMonth: string;
	/** Raw "YYYY-MM", which sorts chronologically where the label wouldn't. */
	agingStart: string;
	/**
	 * Raw "YYYY-MM-DDTHH:mm:ss" from the API, kept unparsed: it is only ever
	 * compared, and that format sorts correctly as a string.
	 */
	updatedAt: string;
	/** When the case was assigned to its officer, local time; "" when never. */
	assignedAt: string;
	/** Null when the case has never been called. */
	callOutcome: string | null;
	/** Remark chip, e.g. "PROMISE". Null when the case carries none. */
	remark: string | null;
	/** Why the account fell into collections; null when unset. */
	reason: string | null;
	/** How it is failing, e.g. "STOP PAYMENT"; null when unset. */
	acctType: string | null;
	/** Numbers on record, as the call picker offers them. */
	mobileNumbers: string[];
	/** Remarks on those numbers, by number. */
	numberRemarks: NumberRemarks;
	/** Outstanding balance; null when the endpoint carries no figure. */
	outstanding: number | null;
	/** Latest generated settlement amount; null when none has been generated. */
	settlement: number | null;
	/** The loan's disbursement date, "YYYY-MM-DD"; null when unknown. */
	disbursedDate: string | null;
	/** The borrower's home address in one line; null when none is on record. */
	fullAddress: string | null;
	/** The loan's amount; null when no loan matches. */
	loanAmount: number | null;
	/**
	 * Primary key of the collection row, required to write an update against it.
	 * Null only on a payload that predates the paged response.
	 */
	rowId: number | null;
};

/** Activity types the add-update endpoint accepts, per `type` in the body. */
export type AddUpdateType = "PROMISE" | "CALL" | "PAYMENT" | "FOLLOW_UP";

/** `ActivityKind` (UI vocabulary) → the wire's `type`. */
export const ADD_UPDATE_TYPES: Record<ActivityKind, AddUpdateType | null> = {
	promise: "PROMISE",
	call: "CALL",
	payment: "PAYMENT",
	remark: "FOLLOW_UP",
	// Retired from the picker; kept so the timeline can still render old rows.
	note: null,
};

/**
 * An outcome as the wire names it, paired with what the officer reads.
 *
 * The backend stores the short code; the UI never shows it, so the two travel
 * together rather than being mapped at the call site.
 */
export type OutcomeOption = {
	code: string;
	label: string;
};

/** Outcomes for a logged call — `outcome` when type is CALL. */
export const CALL_OUTCOMES: OutcomeOption[] = [
	{ code: "PTP", label: "Promise To Pay" },
	{ code: "BP", label: "Broken Promise" },
	{ code: "PLM", label: "Paid Last Month" },
	{ code: "RNA", label: "Ringing No Answer" },
	{ code: "UTC", label: "Untraceable" },
	{ code: "HTG", label: "Hard To Get" },
	{ code: "NIS", label: "Not In Service" },
];

/** Banks a manual payment can be received into, per lending entity. */
export const PAYMENT_BANKS: Record<string, string[]> = {
	JP: ["BKR", "PBB"],
	AIMD: ["BANK ISLAM"],
	JADI: ["AMBANK"],
	KWW: ["CIMB", "BKR"],
};

/**
 * Body row of /collection/modify/manual-payment/add-payment — the endpoint
 * takes a list, one row per payment, and files it as "Pending Finance".
 *
 * `dno`, not `dNo`: the backend's ManualPaymentMasterList has an unannotated
 * getDNo(), from which Jackson derives "dno"; any other casing silently fails
 * to bind and the row is rejected as missing its D_NO.
 */
export type AddManualPaymentRow = {
	entity: string;
	dno: string;
	ic: string;
	name: string;
	bank: string;
	amountPaid: number;
	/** LocalDateTime on the backend: "YYYY-MM-DDT00:00:00". */
	receiptDate: string;
	remarks?: string;
};

/**
 * A saved row from add-payment. Only `createdDatetime` is read: the receipt's
 * file name ends with it, the same as on the manual payment page.
 */
export type AddedManualPayment = {
	/**
	 * LocalDateTime, no zone — normally "2026-10-05T12:34:56.789"; read as an
	 * array of parts too, should the backend ever write dates as timestamps.
	 */
	createdDatetime?: string | number[] | null;
};

/**
 * Makes a customer's name safe in a receipt file name: runs of anything but
 * letters and digits become one "_", with none at either end.
 *
 * MUST match `sanitizeNameForFilename` on the manual payment page, since both
 * apps name receipts the same way for Finance. Replace this body with that
 * one if it differs.
 */
export function sanitizeNameForFilename(name: string): string {
	return name
		.trim()
		.replace(/[^A-Za-z0-9]+/g, "_")
		.replace(/^_+|_+$/g, "");
}

/** createdDatetime → epoch ms, read as local time like the manual payment page's dayjs. */
function createdMs(created: AddedManualPayment["createdDatetime"]): number {
	if (Array.isArray(created)) {
		const [year, month = 1, day = 1, hour = 0, minute = 0, second = 0, nano = 0] =
			created;
		return new Date(
			year,
			month - 1,
			day,
			hour,
			minute,
			second,
			Math.floor(nano / 1e6),
		).getTime();
	}
	// A bare "YYYY-MM-DDTHH:mm:ss" parses as local time, as dayjs does.
	return created ? new Date(created).getTime() : NaN;
}

/**
 * The receipt's file name, built exactly as the manual payment page does:
 * {receiptDate}_{amount, 2dp}_{ic}_{name}_{createdMs}.pdf.
 *
 * Null when createdDatetime is missing or unreadable: without it the name
 * wouldn't match the saved row, so the receipt couldn't be tied to it.
 */
export function receiptFileName({
	receiptDate,
	amount,
	ic,
	name,
	created,
}: {
	/** "YYYY-MM-DD". */
	receiptDate: string;
	amount: number;
	ic: string;
	name: string;
	created: AddedManualPayment["createdDatetime"];
}): string | null {
	const ms = createdMs(created);
	if (!Number.isFinite(ms)) return null;
	return `${receiptDate}_${amount.toFixed(2)}_${ic}_${sanitizeNameForFilename(name)}_${ms}.pdf`;
}

/** How a payment settles the account — `outcome` when type is PAYMENT. */
export const PAYMENT_OUTCOMES: OutcomeOption[] = [
	{ code: "PS", label: "Partial Settlement" },
	{ code: "FS", label: "Full Settlement" },
	{ code: "PAID", label: "Paid" },
	{ code: "SETTLE", label: "Paid Balance Settlement" },
	{ code: "NA", label: "Already Paid All Arrears" },
	{ code: "MDI", label: "Malaysian Department of Insolvency" },
];

/**
 * A follow up's outcome — required, and saved as the case's outcome as Call
 * and Payment outcomes are. NA and MDI are the same codes Payment uses, so
 * they mean the same thing everywhere (NA moves the case to NA Cases).
 */
export const FOLLOW_UP_OUTCOMES: OutcomeOption[] = [
	{ code: "NA", label: "NA (Already Paid All Arrears)" },
	{ code: "ACCEPTED", label: "Accepted" },
	{ code: "NEW", label: "New" },
	{ code: "SETTLED", label: "Settled" },
	{ code: "MDI", label: "MDI (Malaysian Department of Insolvency)" },
];

/**
 * Body of /collection/modify/case/add-update.
 *
 * One shape for all four types — the backend reads only the fields its `type`
 * calls for, so the rest are omitted rather than sent null.
 */
export type AddUpdateRequest = {
	rowId: number;
	type: AddUpdateType;
	/** PROMISE and PAYMENT only. */
	amount?: number;
	/** CALL, PAYMENT and FOLLOW_UP — the short code, e.g. "PTP". */
	outcome?: string;
	/** PROMISE only, "yyyy-MM-dd". */
	promiseBy?: string;
	/** PAYMENT only, "yyyy-MM-dd". */
	paymentDate?: string;
	/** FOLLOW_UP only, "yyyy-MM-dd". */
	followUpOn?: string;
	/** Any type, optional — the case's number the customer was reached on. */
	contactNumber?: string;
	notes?: string;
};

/**
 * Response of /collection/modify/case/add-update.
 *
 * Which fields come back depends on `TYPE`, so everything past the first three
 * is optional.
 */
export type AddUpdateResponse = {
	ROW_ID: number;
	TYPE: AddUpdateType;
	UPDATED_BY: string;
	NOTES?: string | null;
	RECENT_CALL_OUTCOME?: string;
	RECENT_CALL_OUTCOME_DESC?: string | null;
	PROMISE_AMOUNT?: number;
	PROMISE_BY?: string;
	AMOUNT?: number;
	PAYMENT_DATE?: string;
	FOLLOW_UP_ON?: string;
};

/** Body of /collection/query/dashboard/list-of-remarks. */
export type GetRemarksRequest = {
	rowId: number;
};

/** Body of /collection/query/dashboard/customer-info. */
export type CustomerInfoRequest = {
	entity: string;
	dNo: string;
};

/** Body of /collection/query/dashboard/total-settlement. */
export type TotalSettlementRequest = {
	entity: string;
	dNo: string;
};

/**
 * Response of /collection/query/dashboard/total-settlement.
 *
 * What the customer would pay to close the account, and the deduction window
 * it is calculated over.
 */
export type TotalSettlementResponse = {
	ENTITY: string;
	D_NO: string;
	/** First deduction month in the window, "YYYY-MM". */
	DEDUCTION_MTH: string | null;
	/** Last month in the window, "YYYY-MM". */
	END_MONTH: string | null;
	SETTLEMENT_AMOUNT: number | null;
};

/**
 * Manual-payment split both case-figure endpoints return, summed from
 * manual_payment_master_list by status.
 */
type ManualPaymentSplit = {
	ENTITY: string;
	D_NO: string;
	OCCPN_GROUP: string | null;
	MANUAL_CONFIRMED: number | null;
	/** Status "Pending Finance". */
	MANUAL_PENDING: number | null;
	MANUAL_REJECTED: number | null;
	/** Confirmed + pending + rejected. */
	MANUAL_TOTAL: number | null;
};

/**
 * Response of /collection/query/dashboard/case-settlement-manual.
 *
 * Answers for a closed case; an unknown one comes back with the message
 * CASE_SETTLEMENT_NOT_FOUND and no figures.
 */
export type CaseSettlementManualResponse = ManualPaymentSplit & {
	TOTAL_SETTLEMENT_AMOUNT: number | null;
	/** "YYYY-MM" of the latest generated settlement. */
	LATEST_DEDUCTION_MTH: string | null;
};

/**
 * Response of /collection/query/dashboard/case-outstanding-manual.
 *
 * Answers for an active case; an unknown one comes back with the message
 * CASE_OUTSTANDING_NOT_FOUND and no figures.
 */
export type CaseOutstandingManualResponse = ManualPaymentSplit & {
	/** Sum of SHORT across the repayment history. */
	TOTAL_SHORT: number | null;
	/** TOTAL_SHORT less confirmed manual payments. */
	TOTAL_OUTSTANDING_CONFIRMED: number | null;
	/** TOTAL_SHORT less every manual payment, whatever its status. */
	TOTAL_OUTSTANDING_ALL: number | null;
};

/** The Overview tab's five stat cards; null where the case has no figure. */
export type CaseFigures = {
	outstanding: number | null;
	manualConfirmed: number | null;
	manualPending: number | null;
	manualRejected: number | null;
	manualTotal: number | null;
};

/** Settlement figure as the Overview tab renders it. */
export type Settlement = {
	amount: number | null;
	deductionMonth: string | null;
	endMonth: string | null;
};

/**
 * Response of /collection/query/dashboard/customer-info.
 *
 * Three independent blocks, any of which can be null when the case has no
 * record of that kind. Replaces the base64 AppSheet form that Customer Info
 * used to decode — this is structured, and present far more often.
 */
export type CustomerInfoResponse = {
	ENTITY: string;
	D_NO: string;
	ADDRESS: {
		ADDRESS: string | null;
		CITY: string | null;
		STATE: string | null;
		POSTCODE: string | null;
		COUNTRY: string | null;
		HOME_PHONE: string | null;
	} | null;
	EMPLOYMENT: {
		EMPLOYMENT_TYPE: string | null;
		EMPLOYER_NAME: string | null;
		JOB: string | null;
		JOB_CLASSIFICATION: string | null;
		ADDRESS: string | null;
		CITY: string | null;
		STATE: string | null;
		POSTCODE: string | null;
		COUNTRY: string | null;
		OFFICE_NUMBER: string | null;
		JABATAN: string | null;
		UNIT: string | null;
		BAHAGIAN: string | null;
		EMPLOYMENT_START_DATE: string | null;
		RETIREMENT_AGE: number | string | null;
		PENCEN_KWSP: string | null;
		SALARY: number | string | null;
		EXISTING_DEDUCTION: number | string | null;
		LENGTH_OF_SERVICE: string | null;
		EMPLOYER_CODE: string | null;
		EMPLOYEE_CODE: string | null;
		ADDITIONAL_INCOME_SOURCE: string | null;
		ADDITIONAL_INCOME: number | string | null;
		GRADE: string | null;
	} | null;
	/** Next of kin. */
	WARIS: {
		ID_NUMBER: string | null;
		NAME: string | null;
		MOBILE_NUMBER: string | null;
		RELATIONSHIP: string | null;
		EMAIL: string | null;
		EMPLOYER: string | null;
		EMPLOYER_ADDRESS: string | null;
		EMPLOYER_CITY: string | null;
		EMPLOYER_POSCODE: string | null;
		EMPLOYER_STATE: string | null;
		OFFICE_NUMBER: string | null;
		JOB: string | null;
		SALARY: number | string | null;
		START_WORK_DATE: string | null;
		WORK_DURATION: string | null;
	} | null;
};

/**
 * Body of /collection/modify/assign-case/update, as this feature uses it.
 *
 * The endpoint accepts more fields (officer, reason, acct type), but the home
 * feature only ever adds a phone number — editing the rest belongs to the
 * Assign Case page. Deliberately not imported from `features/assign-case`:
 * features never depend on each other.
 *
 * The array REPLACES what is stored rather than appending, so callers send the
 * complete list.
 */
export type SaveMobileNumbersRequest = CaseKey & {
	mobileNumbers: string[];
	/**
	 * Remarks by number, REPLACING what is stored like the list does — send
	 * every remark to keep. Left out, the stored remarks stay as they are.
	 */
	mobileNumberRemarks?: NumberRemarks;
};

/**
 * How assign-case/update finds a case: by D_NO (D_NO_REQUIRED without it),
 * with the entity needed when that D_NO exists under two of them
 * (ENTITY_REQUIRED otherwise) — so callers send it whenever they know it.
 */
export type CaseKey = {
	dNo: string;
	entity?: string;
};

/**
 * Partial update of a case's classification — the two chips by the name.
 *
 * Only the field being changed is sent: the endpoint leaves omitted fields
 * alone, so including both would let a stale value overwrite one set
 * elsewhere.
 */
export type SaveCaseClassificationRequest = CaseKey & {
	/** OCCPN_GROUP — why the account fell into collections. */
	reason?: string;
	/** ACCT_TYPE — how it is failing. */
	acctType?: string;
};

/**
 * Values the two chips can be set to, from assign-case/options.
 *
 * Fetched by the home feature rather than imported from features/assign-case:
 * features never depend on one another, so the shared endpoint is called twice
 * with its own narrow type each time.
 */
export type CaseClassificationOptions = {
	reasons: string[];
	acctTypes: string[];
};

/** Wire shape of assign-case/options, narrowed to what the chips need. */
export type AssignCaseOptionsResponse = {
	REASONS: string[] | null;
	ACCT_TYPES: string[] | null;
};

/**
 * One logged activity, as `get-remarks` returns it.
 *
 * Note `CALL_REMARKS` is an array here, unlike `list-of-cases`, where the same
 * key carries a single summary string.
 */
export type CallRemarkResponse = {
	/** When it was logged, "YYYY-MM-DD HH:mm:ss" — note the space, not a T. */
	at: string;
	/** Officer id. */
	by: string;
	/** Officer's name from collector_user; null when there is no match. */
	by_name?: string | null;
	/** The promise/payment/follow-up date the entry carries, "YYYY-MM-DD". */
	date: string | null;
	note: string | null;
	type: AddUpdateType;
	amount: number | null;
	/** Short outcome code for CALL and PAYMENT, e.g. "PTP". */
	outcome: string | null;
	/** The number the customer was reached on, digits only; absent when none was noted. */
	contact?: string | null;
};

/**
 * Response of /collection/query/dashboard/list-of-remarks.
 *
 * The case's current promise/follow-up state plus the full activity log.
 */
export type GetRemarksResponse = {
	ROW_ID: number;
	OFFICER_ID: string | null;
	ENTITY: string;
	D_NO: string;
	CUST_NAME: string;
	PROMISE_AMOUNT: number | null;
	PROMISE_BY: string | null;
	PROMISE_FULFILLED: boolean | null;
	RECENT_CALL_OUTCOME: string | null;
	RECENT_CALL_OUTCOME_DESC: string | null;
	FOLLOW_UP_ON: string | null;
	/**
	 * Collapses to a bare object when the case has exactly one remark, so this
	 * is not always the array it looks like — see `toArray` in api.ts.
	 */
	/**
	 * The activity log. Empty comes back as `{}`, not `[]`, so anything that is
	 * not an array means "no remarks".
	 */
	CALL_REMARKS: CallRemarkResponse[] | Record<string, never> | null;
};

/** The wire's `type` → the UI's `ActivityKind`. Inverse of ADD_UPDATE_TYPES. */
export const ACTIVITY_KINDS: Record<AddUpdateType, ActivityKind> = {
	PROMISE: "promise",
	CALL: "call",
	PAYMENT: "payment",
	FOLLOW_UP: "remark",
};

/** Heading per activity kind, matching the Add Update drawer's wording. */
export const ACTIVITY_TITLES: Record<ActivityKind, string> = {
	promise: "Promise Added",
	call: "Phone Call",
	payment: "Payment Received",
	// FOLLOW_UP on the wire — titled as the officer would say it, not as the
	// kind is named internally.
	remark: "Follow up",
	note: "Note Added",
};

/**
 * Chip label per `CALL_REMARKS` value — the list shows the wire's update type,
 * which reads as a shouty constant otherwise.
 */
export const REMARK_LABELS: Record<string, string> = {
	PROMISE: "Promised",
	CALL: "Called",
	PAYMENT: "Paid",
	FOLLOW_UP: "Follow up",
};

/** The chip's text: a known code's label, or the raw value if unrecognised. */
export function remarkLabel(remark: string): string {
	return REMARK_LABELS[remark] ?? remark;
}

/**
 * Wire shape of /service-collection/collection/query/dashboard/total-promise.
 *
 * One row per collector, over the cases whose latest outcome is PTP — a broken
 * (BP) or paid promise no longer counts. Scoped to the caller: a collector gets
 * their own row, an admin every collector's.
 */
export type TotalPromiseResponse = {
	OFFICER_ID: string | null;
	TOTAL_PROMISE_AMOUNT: number | null;
	TOTAL_PROMISE_CASES: number | null;
};

/** The Total Promises card's figures, summed across the rows returned. */
export type PromiseTotals = {
	amount: number;
	cases: number;
};

export type StatCard = {
	key: string;
	label: string;
	value: string;
	caption: string;
	/** Accent color for the leading icon chip. */
	tone: "blue" | "amber" | "emerald" | "violet";
	icon: "assigned" | "outstanding" | "paid" | "promises";
};

/**
 * Card definitions — labels, icons and tones. Values are placeholders overridden
 * by the live API; a card whose call fails shows zero rather than a made-up
 * figure, so nothing on screen is ever invented.
 */
export const stats: StatCard[] = [
	{
		key: "assigned",
		label: "Total Assigned",
		value: "0",
		caption: "Accounts",
		tone: "blue",
		icon: "assigned",
	},
	{
		key: "outstanding",
		label: "Total Outstanding",
		value: formatRM(0),
		caption: "Across all accounts",
		tone: "amber",
		icon: "outstanding",
	},
	{
		// TOTAL_RECOVERED from dashboard/summary: confirmed manual payments on
		// the caller's cases, all time.
		key: "paid",
		label: "Total Paid",
		value: formatRM(0),
		caption: "Confirmed payments",
		tone: "emerald",
		icon: "paid",
	},
	{
		key: "promises",
		label: "Total Promises",
		// Zero until an endpoint provides it — a placeholder figure here would
		// read as real data.
		value: formatRM(0),
		caption: "Upcoming",
		tone: "violet",
		icon: "promises",
	},
];
