/**
 * Monthly Collection — every manual payment received in a month, for the
 * Recovery team's Monthly Collection Summary.
 */

export const PAYMENT_ENTITIES = ["JP", "KWW"] as const;
export type PaymentEntity = (typeof PAYMENT_ENTITIES)[number];

/** Rows per page, as on the other lists. */
export const PAYMENT_PAGE_SIZE = 50;

/** One payment, as the table renders it. */
export type Payment = {
	rowId: number;
	entity: string;
	dNo: string;
	ic: string;
	name: string;
	/** The officer the account is assigned to; null when it has none. */
	officer: string | null;
	/** ISO "YYYY-MM-DD" — sorts as a string. */
	paymentDate: string;
	amount: number;
	bank: string | null;
	remarks: string | null;
	receiptNo: string | null;
	status: string | null;
};

/** A row of the By Collector view. */
export type CollectorTotal = {
	officer: string;
	payments: number;
	customers: number;
	amount: number;
};

/** A row of the By Customer view. */
export type CustomerTotal = {
	entity: string;
	dNo: string;
	name: string;
	officer: string | null;
	payments: number;
	amount: number;
	/** The latest payment's date in the month. */
	lastPaymentDate: string;
};

/** Wire row of manual-payment/list-by-month — the ManualPaymentMasterList entity. */
export type PaymentResponse = {
	rowId: number;
	entity: string;
	dno?: string;
	DNo?: string;
	ic: string;
	name: string;
	receiptNo: string | null;
	/** "2026-08-14T00:00:00" or an epoch, depending on the serialiser. */
	receiptDate: string | number | number[] | null;
	remarks: string | null;
	amountPaid: number | string | null;
	bank: string | null;
	status: string | null;
};

/** responseDetails of manual-payment/list-by-month; null for an empty month. */
export type PaymentsByMonthResponse = {
	records?: PaymentResponse[];
	totalAmountPaid?: number;
	/** D_NO → the officer's name (or id), for accounts that have one. */
	officers?: Record<string, string>;
} | null;

export const MONTHS = [
	"January",
	"February",
	"March",
	"April",
	"May",
	"June",
	"July",
	"August",
	"September",
	"October",
	"November",
	"December",
] as const;

/** Years offered, newest first — payments are recorded from 2019. */
export function paymentYears(now = new Date()): number[] {
	const years: number[] = [];
	for (let year = now.getFullYear(); year >= 2019; year--) years.push(year);
	return years;
}

/** "MM/yyyy", as the endpoint takes it. month is 1–12. */
export function monthYearParam(month: number, year: number): string {
	return `${String(month).padStart(2, "0")}/${year}`;
}

/**
 * The remark as entered, without the audit prefix a pending entry carries
 * ("2026-07-22T09:51:07.43 : Atiqah : (Added New Entry) - PAID FULL SETTLEMENT").
 */
export function cleanRemarks(remarks: string | null): string | null {
	if (!remarks) return null;
	const text = remarks.replace(/^\d{4}-\d{2}-\d{2}T[\d:.]+\s*:\s*[^:]*:\s*\([^)]*\)\s*-\s*/, "").trim();
	return text || null;
}

/** "2026-08-14" → "14/08/2026". */
export function formatPaymentDate(iso: string): string {
	const [year, month, day] = iso.split("-");
	return year && month && day ? `${day}/${month}/${year}` : iso;
}
