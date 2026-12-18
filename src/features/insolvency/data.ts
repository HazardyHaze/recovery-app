/**
 * Shapes and stage definitions for the Insolvency pages.
 *
 * Data is recal_jp_financial_module.insolvency_list: one row per account
 * (USER_ID, the same value as a collection case's D_NO). The stage and field
 * definitions below drive the case page's forms, so feedback on stages or
 * fields is a change to this file rather than to the components.
 */

/**
 * What the table stores for "this step hasn't happened yet" — not a real
 * date, so it's shown as empty.
 */
export const DATE_PLACEHOLDER = "1990-01-01";

/** Wire shape of one row from /collection/insolvency/query/list-of-cases. */
export type InsolvencyListResponse = {
	ENTITY: string | null;
	/** The account — same value as a collection case's D_NO. */
	USER_ID: string | null;
	KEY_ID: string | null;
	BLCODE: string | null;
	ID_NUMBER: string | null;
	NAME: string | null;
	OFFERED_AMOUNT: number | null;
	BANKRUPTCY_DATE: string | null;
	BANKRUPTCY_REF: string | null;
	INSOLVENCY_STATUS: string | null;
	INSOLVENCY_REMARKS: string | null;
	JUARA_STATUS: string | null;
	JUARA_REMARKS: string | null;
	TUNTUTAN_CLAIMED: number | null;
	TUNTUTAN_APPROVED: number | null;
	INSOLVENCY_STATE: string | null;
};

/** Wire shape of one row from /collection/insolvency/query/loanlist/{userId}. */
export type InsolvencyRecordResponse = {
	ENTITY: string | null;
	USER_ID: string | null;
	NAME: string | null;
	ID_NUMBER: string | null;
	BANKRUPTCY_DATE: string | null;
	BANKRUPTCY_REF: string | null;
	OFFERED_AMOUNT: number | null;
	DATE_SIGN_BUKTI_HUTANG: string | null;
	DATE_ANGKAT_SUMPAH: string | null;
	DATE_SENT_INSOLVENCY: string | null;
	INSOLVENCY_STATE: string | null;
	INSOLVENCY_PIC: string | null;
	DATE_INSOLVENCY_REPLY: string | null;
	INSOLVENCY_STATUS: string | null;
	INSOLVENCY_REMARKS: string | null;
	TUNTUTAN_CLAIMED: number | null;
	TUNTUTAN_APPROVED: number | null;
	DATE_JUARA_STATUS: string | null;
	JUARA_STATUS: string | null;
	JUARA_REMARKS: string | null;
	/**
	 * The loan's id, looked up by the backend from the entity's loan table —
	 * the folder the account's documents are filed under. Null when no loan
	 * matches; optional for a backend not yet sending it.
	 */
	LOAN_ID?: string | null;
	/** Stage 1's amounts; optional for a backend not yet sending them. */
	POSTAGE_TUNTUTAN?: number | null;
	BAYARAN_BORANG_HUTANG?: number | null;
};

/** One account on the insolvency list, as the list renders it. */
export type InsolvencyCase = {
	/** Unique row key. */
	id: string;
	entity: string;
	/** USER_ID — the account, same as a case's D_NO. */
	dNo: string;
	blCode: string;
	ic: string;
	name: string;
	/** OFFERED_AMOUNT. */
	loanAmount: number | null;
	/** TUNTUTAN_CLAIMED. */
	claimed: number | null;
	/** "YYYY-MM-DD"; "" until the bankruptcy happens. */
	bankruptDate: string;
	bankruptRefNo: string;
	insolvencyState: string;
	insolvencyStatus: string;
	juaraStatus: string;
};

/**
 * One account's full workflow record, as the case page renders it.
 *
 * Field names match update-insolvency's body, so a stage field's key is both
 * where its value is read from and what it's saved as. Dates are
 * "YYYY-MM-DD", "" for not yet; text is "" for none.
 */
export type InsolvencyRecord = {
	entity: string;
	userId: string;
	/** Folder name for the documents in S3; "" when the backend found none. */
	loanId: string;
	name: string;
	ic: string;
	bankruptcyDate: string;
	bankruptcyRef: string;
	offeredAmount: number | null;
	dateSignBuktiHutang: string;
	dateAngkatSumpah: string;
	dateSentInsolvency: string;
	insolvencyState: string;
	insolvencyPic: string;
	dateInsolvencyReply: string;
	insolvencyStatus: string;
	insolvencyRemarks: string;
	tuntutanClaimed: number | null;
	tuntutanApproved: number | null;
	/** POSTAGE_TUNTUTAN — Stage 1. */
	postageTuntutan: number | null;
	/** BAYARAN_BORANG_HUTANG — Stage 1. Saved under this name. */
	bayaranBorangTuntutan: number | null;
	dateJuaraStatus: string;
	juaraStatus: string;
	juaraRemarks: string;
};

/** The fields update-insolvency can save. */
export type InsolvencyField = Exclude<
	keyof InsolvencyRecord,
	| "entity"
	| "userId"
	| "loanId"
	| "name"
	| "ic"
	| "bankruptcyDate"
	| "bankruptcyRef"
	| "offeredAmount"
>;

/** A Stage 1 document already in S3. */
export type UploadedDocument = {
	/** One of DOCUMENT_TYPES — the file is named after it. */
	documentType: string;
	/** ISO timestamp of the upload. */
	uploadedAt: string | null;
};

/**
 * Body of /collection/insolvency/modify/update-insolvency. Only `userId` is
 * required; a field left out keeps its value — and so does one sent as null,
 * so a field can't be cleared back to empty.
 */
export type InsolvencyUpdate = {
	userId: string;
	/** Only needed when the account exists under two entities. */
	entity?: string;
} & Partial<Record<InsolvencyField, string | number>>;

/** What a save did, from update-insolvency's response. */
export type InsolvencyUpdateResult = {
	rowsUpdated: number;
	/** Loans the save marked STOP PAYMENT - INSOLVENCY. */
	loansUpdated: number;
	/** Loans left alone because they were already SETTLED. */
	loansSettledSkipped: number;
	/** The record after the save. */
	record: InsolvencyRecord | null;
};

/** Rows per page in the list. */
export const INSOLVENCY_PAGE_SIZE = 50;

/** A form field on a stage. `key` is the record field it reads and saves. */
export type StageField =
	| { key: InsolvencyField; label: string; type: "date" }
	| { key: InsolvencyField; label: string; type: "money" }
	| { key: InsolvencyField; label: string; type: "text"; placeholder?: string; maxLength: number }
	| { key: InsolvencyField; label: string; type: "textarea"; placeholder?: string; maxLength: number }
	/**
	 * A history the backend appends to: earlier entries are shown read-only and
	 * the input is for a new one, saved on its own line. `maxLength` is the
	 * column's whole size, shared by every entry.
	 */
	| { key: InsolvencyField; label: string; type: "log"; placeholder?: string; maxLength: number }
	/**
	 * Options are the values saved — capitals with underscores, the style the
	 * table already holds (e.g. RECEIVED_MDI_RECEIPT); shown with spaces.
	 */
	| { key: InsolvencyField; label: string; type: "choice"; options: string[] };

/**
 * A status as compared: capitals, with underscores and spaces alike as one
 * space — so "Received MDI Receipt" and "RECEIVED_MDI_RECEIPT" are the same.
 */
export function normalizeChoice(value: string): string {
	return value.trim().toUpperCase().replace(/[\s_]+/g, " ");
}

/** "RECEIVED_MDI_RECEIPT" → "RECEIVED MDI RECEIPT". */
export function choiceLabel(value: string): string {
	return normalizeChoice(value);
}

/** A titled group of fields, shown side by side with the stage's others. */
export type StagePanel = {
	title: string;
	subtitle: string;
	fields: StageField[];
};

/** One workflow stage. Stage 1 is the document intake; the rest are forms. */
export type Stage = {
	number: number;
	title: string;
	/** One line under the title on the stage panel. */
	subtitle: string;
	/** Every field on the stage — what completes it and what Save sends. */
	fields: StageField[];
	/**
	 * Lays the fields out in titled panels side by side instead of one form.
	 * Their fields must be exactly the stage's `fields`.
	 */
	panels?: StagePanel[];
};

const INSOLVENCY_STATUS_FIELDS: StageField[] = [
	{ key: "dateInsolvencyReply", label: "Date of Decision", type: "date" },
	{
		key: "insolvencyStatus",
		label: "Decision",
		type: "choice",
		options: ["ACCEPTED", "PARTIALLY_ACCEPTED", "REJECTED"],
	},
	{ key: "tuntutanClaimed", label: "Tuntutan Claimed (RM)", type: "money" },
	{
		key: "insolvencyRemarks",
		label: "Remarks",
		// Appended by the backend, never overwritten.
		type: "log",
		placeholder: "Add a remark for this decision",
		maxLength: 255,
	},
];

const JUARA_STATUS_FIELDS: StageField[] = [
	{ key: "dateJuaraStatus", label: "Date", type: "date" },
	{
		key: "juaraStatus",
		label: "Status",
		type: "choice",
		options: ["SUBMITTED", "RETURNED", "RECEIVED_MDI_RECEIPT"],
	},
	{
		key: "juaraRemarks",
		label: "Remarks",
		type: "textarea",
		placeholder: "Enter closing notes here...",
		maxLength: 255,
	},
];

/**
 * The five stages, in order, mapped to insolvency_list's columns.
 *
 * Insolvency Status and Juara Status are one stage — Stage 5 — on Kishen's
 * feedback (25 Feb 2026), laid out as two panels side by side. Tuntutan
 * Approved isn't shown, on the same feedback, though the API still carries it.
 */
export const STAGES: Stage[] = [
	{
		number: 1,
		title: "Documents Listing",
		subtitle: "Intake all required documents",
		// Under the document matrix, per Kishen's feedback.
		fields: [
			{ key: "postageTuntutan", label: "Postage Tuntutan (RM)", type: "money" },
			{
				key: "bayaranBorangTuntutan",
				label: "Bayaran Borang Tuntutan (RM)",
				type: "money",
			},
		],
	},
	{
		number: 2,
		title: "Sign of Bukti Hutang",
		subtitle: "Proof of debt signed",
		fields: [{ key: "dateSignBuktiHutang", label: "Date Signed", type: "date" }],
	},
	{
		number: 3,
		title: "Angkat Sumpah",
		subtitle: "Oath taken",
		fields: [{ key: "dateAngkatSumpah", label: "Date", type: "date" }],
	},
	{
		number: 4,
		title: "Submit Insolvency",
		subtitle: "Claim submitted to MDI",
		fields: [
			{ key: "dateSentInsolvency", label: "Date Submitted", type: "date" },
			{
				key: "insolvencyState",
				label: "MDI State",
				type: "text",
				placeholder: "e.g. PAHANG",
				maxLength: 45,
			},
			{
				key: "insolvencyPic",
				label: "Person in Charge",
				type: "text",
				placeholder: "e.g. AIMAN",
				maxLength: 255,
			},
		],
	},
	{
		number: 5,
		title: "Insolvency & Juara Status",
		subtitle: "Adjudication outcome and internal Juara tracking",
		fields: [...INSOLVENCY_STATUS_FIELDS, ...JUARA_STATUS_FIELDS],
		panels: [
			{
				title: "Insolvency Status",
				subtitle: "Track adjudication outcome",
				fields: INSOLVENCY_STATUS_FIELDS,
			},
			{
				title: "Juara Status",
				subtitle: "Internal Juara tracking",
				fields: JUARA_STATUS_FIELDS,
			},
		],
	},
];

/**
 * What a stage still needs before it counts as complete, by label.
 *
 * Every field saved — read from the saved record, not unsaved edits, so a
 * stage completes when it's saved — and for Stage 1 every document uploaded
 * too. `uploaded` is null while the documents are still loading, which
 * leaves Stage 1 incomplete until they're known. Labels name their panel
 * where a stage has two, since both have a "Remarks" and a date.
 */
export function missingForStage(
	stage: Stage,
	record: InsolvencyRecord | null,
	uploaded: ReadonlySet<string> | null,
): string[] {
	const panelOf = (field: StageField) =>
		stage.panels?.find((panel) => panel.fields.includes(field))?.title;

	const fields = stage.fields
		.filter((field) => {
			const value = record?.[field.key];
			return typeof value === "number" ? !(value > 0) : !value;
		})
		.map((field) => {
			const panel = panelOf(field);
			return panel ? `${field.label} (${panel})` : field.label;
		});

	const documents =
		stage.number === 1 ? DOCUMENT_TYPES.filter((type) => !uploaded?.has(type)) : [];

	return [...documents, ...fields];
}

/**
 * The stage the case is working on — the first that isn't complete. Stages
 * must be completed in order, so every stage after it is locked. Null once
 * all of them are complete.
 */
export function openStage(
	record: InsolvencyRecord | null,
	uploaded: ReadonlySet<string> | null,
): number | null {
	const next = STAGES.find(
		(stage) => missingForStage(stage, record, uploaded).length > 0,
	);
	return next?.number ?? null;
}

/** Documents Stage 1 takes in, in the order they're listed. */
export const DOCUMENT_TYPES = [
	"Cover Letter",
	"Bukti Hutang",
	"Loan Agreement",
	"Proksi Am",
	"Statement of Account",
	"Postage Cheque",
	"Notis Kebankrapan",
] as const;

/** "RM 1,234.50". */
export function formatRM(value: number): string {
	return `RM ${new Intl.NumberFormat("en-MY", {
		minimumFractionDigits: 2,
		maximumFractionDigits: 2,
	}).format(value)}`;
}

/** Link to an account's workflow page. */
export function insolvencyCasePath(entity: string, dNo: string): string {
	return `/insolvency/${encodeURIComponent(entity)}/${encodeURIComponent(dNo)}`;
}
