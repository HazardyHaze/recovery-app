/**
 * Monthly Collection endpoint.
 *
 * Conventions as in the other features: wire shapes in ./data.ts, wire casing
 * mapped to camelCase here, every endpoint POST.
 */

import { api } from "@/lib/api/client";
import { SERVICE_PATHS } from "@/lib/api/config";
import {
	monthYearParam,
	type Payment,
	type PaymentEntity,
	type PaymentResponse,
	type PaymentsByMonthResponse,
} from "@/features/payments/data";

const BASE = SERVICE_PATHS.collection;

/**
 * "YYYY-MM-DD" from whatever the serialiser sent: an ISO string, epoch
 * milliseconds, or a [year, month, day, …] array.
 */
function toIsoDate(value: PaymentResponse["receiptDate"]): string {
	if (value === null || value === undefined) return "";
	const pad = (n: number) => String(n).padStart(2, "0");
	if (Array.isArray(value)) {
		const [year, month, day] = value;
		return year ? `${year}-${pad(month ?? 1)}-${pad(day ?? 1)}` : "";
	}
	if (typeof value === "number") {
		const date = new Date(value);
		return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
	}
	return value.slice(0, 10);
}

function toPayment(row: PaymentResponse, officers: Record<string, string>): Payment {
	const dNo = (row.dno ?? row.DNo ?? "").trim();
	const amount = Number(row.amountPaid);
	return {
		rowId: row.rowId,
		entity: row.entity ?? "",
		dNo,
		ic: row.ic ?? "",
		name: row.name ?? "",
		officer: officers[dNo] ?? null,
		paymentDate: toIsoDate(row.receiptDate),
		amount: Number.isFinite(amount) ? amount : 0,
		bank: row.bank?.trim() || null,
		remarks: row.remarks?.trim() || null,
		receiptNo: row.receiptNo?.trim() || null,
		status: row.status?.trim() || null,
	};
}

/**
 * Every manual payment one entity received in a month, oldest first.
 *
 * POST /service-collection/collection/query/manual-payment/collection-by-month
 *   { entity, monthYear: "MM/yyyy" }
 *
 * One query on the month's payments, plus one indexed lookup for the
 * accounts' officers — returned beside the records as D_NO → name.
 *
 * Scoped by the backend from the token: collector admins get every payment,
 * any other collector only those on the accounts assigned to them.
 */
export async function getPaymentsByMonth(
	entity: PaymentEntity,
	month: number,
	year: number,
	accessToken?: string,
): Promise<Payment[]> {
	const result = await api.post<PaymentsByMonthResponse>(
		`${BASE}/collection/query/manual-payment/collection-by-month`,
		{ entity, monthYear: monthYearParam(month, year) },
		{ accessToken },
	);

	// An empty month comes back with no responseDetails at all.
	const officers = result?.officers ?? {};
	return (result?.records ?? []).map((row) => toPayment(row, officers));
}
