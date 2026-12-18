/**
 * NA Cases endpoints.
 *
 * Conventions match the other features: wire shapes in ./data.ts, wire casing
 * mapped to camelCase here, reads are POST.
 */

import { api } from "@/lib/api/client";
import { SERVICE_PATHS } from "@/lib/api/config";
import type { NaCase, NaCaseResponse } from "@/features/na-cases/data";

const BASE = SERVICE_PATHS.collection;

/** Path of the NA case list under the collection service. */
const NA_CASES_PATH = "/collection/query/na-case-list";

/** Wire row → the shape the page renders. */
function toNaCase(row: NaCaseResponse, index: number): NaCase {
	const rowId = Number(row.ROW_ID);
	const accountNo = row.D_NO ?? "";
	const officerId = row.OFFICER_ID?.trim() ?? "";

	return {
		id: Number.isFinite(rowId) ? String(rowId) : `${accountNo}#${index}`,
		rowId: Number.isFinite(rowId) ? rowId : null,
		officerId,
		// The id stands in for an officer collector_user has no name for.
		officerName: row.OFFICER_NAME ?? officerId,
		entity: row.ENTITY ?? "",
		blCode: row.BLCODE?.trim() || null,
		accountNo,
		nric: row.ID_NUMBER ?? "",
		name: row.CUST_NAME ?? "",
		agingMonth: row.AGING_MTH_START ?? "",
		reason: row.OCCPN_GROUP || null,
		acctType: row.ACCT_TYPE || null,
	};
}

/**
 * NA cases — those whose latest call outcome is NA.
 *
 * POST /service-collection/collection/query/na-case-list
 *
 * Every entity by default; `entity` narrows it to one. Scoped by the backend:
 * admins get every collector's cases, a collector only their own.
 *
 * Always sends a JSON body, `{}` for every entity: the route consumes JSON and
 * may reject a request with none.
 */
export async function getNaCases(
	accessToken?: string,
	options?: { entity?: string; next?: RequestInit["next"] },
): Promise<NaCase[]> {
	const rows = await api.post<NaCaseResponse[]>(
		`${BASE}${NA_CASES_PATH}`,
		options?.entity ? { entity: options.entity } : {},
		{ accessToken, next: options?.next },
	);

	// A miss (e.g. INVALID_ENTITY) answers 200 with no list rather than an error.
	return Array.isArray(rows) ? rows.map(toNaCase) : [];
}
