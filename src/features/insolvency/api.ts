/**
 * Insolvency endpoints.
 *
 * Conventions match the other features: wire shapes in ./data.ts, wire casing
 * mapped to camelCase here, all calls POST.
 */

import { api } from "@/lib/api/client";
import { API_BASE_URL, SERVICE_PATHS } from "@/lib/api/config";
import {
	DATE_PLACEHOLDER,
	type InsolvencyCase,
	type InsolvencyListResponse,
	type InsolvencyRecord,
	type InsolvencyRecordResponse,
	type InsolvencyUpdate,
	type InsolvencyUpdateResult,
	type UploadedDocument,
} from "@/features/insolvency/data";

const BASE = `${API_BASE_URL}${SERVICE_PATHS.collection}`;

/** A date, or "" for null and the table's 1990-01-01 "not yet" placeholder. */
function realDate(value: string | null | undefined): string {
	const date = value?.slice(0, 10) ?? "";
	return date === DATE_PLACEHOLDER ? "" : date;
}

/** Text, trimmed, or "" for null. */
function text(value: string | null | undefined): string {
	return value?.trim() ?? "";
}

/** A figure, or null when the backend sent none. */
function amount(value: number | string | null | undefined): number | null {
	const parsed = typeof value === "number" ? value : Number(value);
	return value === null || value === undefined || !Number.isFinite(parsed)
		? null
		: parsed;
}

/**
 * Every account on the insolvency list.
 *
 * POST /insolvency/query/list-of-cases — no body.
 */
export async function getInsolvencyCases(
	accessToken?: string,
): Promise<InsolvencyCase[]> {
	const rows = await api.post<InsolvencyListResponse[]>(
		`${BASE}/insolvency/query/list-of-cases`,
		undefined,
		{ accessToken },
	);
	// INSOLVENCY_LIST_EMPTY answers with no list rather than [].
	const list = Array.isArray(rows) ? rows : [];

	return list.map((row, index) => ({
		// USER_ID alone can repeat across entities; KEY_ID and the index guard
		// the rest.
		id: `${row.ENTITY ?? ""}:${row.USER_ID ?? ""}:${row.KEY_ID ?? index}`,
		entity: text(row.ENTITY),
		dNo: text(row.USER_ID),
		blCode: text(row.BLCODE),
		ic: text(row.ID_NUMBER),
		name: text(row.NAME),
		loanAmount: amount(row.OFFERED_AMOUNT),
		claimed: amount(row.TUNTUTAN_CLAIMED),
		bankruptDate: realDate(row.BANKRUPTCY_DATE),
		bankruptRefNo: text(row.BANKRUPTCY_REF),
		insolvencyState: text(row.INSOLVENCY_STATE),
		insolvencyStatus: text(row.INSOLVENCY_STATUS),
		juaraStatus: text(row.JUARA_STATUS),
	}));
}

/** Wire record → the shape the case page renders. */
function toRecord(row: InsolvencyRecordResponse): InsolvencyRecord {
	return {
		entity: text(row.ENTITY),
		userId: text(row.USER_ID),
		loanId: text(row.LOAN_ID),
		name: text(row.NAME),
		ic: text(row.ID_NUMBER),
		bankruptcyDate: realDate(row.BANKRUPTCY_DATE),
		bankruptcyRef: text(row.BANKRUPTCY_REF),
		offeredAmount: amount(row.OFFERED_AMOUNT),
		dateSignBuktiHutang: realDate(row.DATE_SIGN_BUKTI_HUTANG),
		dateAngkatSumpah: realDate(row.DATE_ANGKAT_SUMPAH),
		dateSentInsolvency: realDate(row.DATE_SENT_INSOLVENCY),
		insolvencyState: text(row.INSOLVENCY_STATE),
		insolvencyPic: text(row.INSOLVENCY_PIC),
		dateInsolvencyReply: realDate(row.DATE_INSOLVENCY_REPLY),
		insolvencyStatus: text(row.INSOLVENCY_STATUS),
		insolvencyRemarks: text(row.INSOLVENCY_REMARKS),
		tuntutanClaimed: amount(row.TUNTUTAN_CLAIMED),
		tuntutanApproved: amount(row.TUNTUTAN_APPROVED),
		postageTuntutan: amount(row.POSTAGE_TUNTUTAN),
		bayaranBorangTuntutan: amount(row.BAYARAN_BORANG_HUTANG),
		dateJuaraStatus: realDate(row.DATE_JUARA_STATUS),
		juaraStatus: text(row.JUARA_STATUS),
		juaraRemarks: text(row.JUARA_REMARKS),
	};
}

/**
 * One account's full workflow record.
 *
 * POST /insolvency/query/loanlist/{userId} — no body.
 *
 * Returns a list because one account number can exist under two entities;
 * `entity` picks the right one. Null when the account isn't on the list.
 */
export async function getInsolvencyRecord(
	userId: string,
	entity: string,
	accessToken?: string,
): Promise<InsolvencyRecord | null> {
	const rows = await api.post<InsolvencyRecordResponse[]>(
		`${BASE}/insolvency/query/loanlist/${encodeURIComponent(userId)}`,
		undefined,
		{ accessToken },
	);
	const list = Array.isArray(rows) ? rows : [];
	const match =
		list.find((row) => text(row.ENTITY).toUpperCase() === entity.toUpperCase()) ??
		list[0];
	return match ? toRecord(match) : null;
}

/*
 * Stage 1 documents — this app's own route (/api/insolvency-documents), which
 * stores them in S3 under htdocs/insolvency/{loanId}/{type}.pdf. Not the
 * backend, so these use fetch directly rather than the backend client.
 */

const DOCUMENTS_ROUTE = "/api/insolvency-documents";

/** Reads the route's { error } message from a failed response. */
async function routeError(response: Response, fallback: string): Promise<Error> {
	const body = (await response.json().catch(() => null)) as { error?: string } | null;
	return new Error(body?.error ?? `${fallback} (${response.status})`);
}

/** The documents already uploaded for a loan. */
export async function getUploadedDocuments(loanId: string): Promise<UploadedDocument[]> {
	const response = await fetch(
		`${DOCUMENTS_ROUTE}?loanId=${encodeURIComponent(loanId)}`,
		{ cache: "no-store" },
	);
	if (!response.ok) throw await routeError(response, "Could not load documents");
	return (await response.json()) as UploadedDocument[];
}

/** Uploads one document, replacing any earlier upload of the same type. */
export async function uploadDocument(
	loanId: string,
	documentType: string,
	file: File,
): Promise<UploadedDocument> {
	const form = new FormData();
	form.append("file", file);
	form.append("loanId", loanId);
	form.append("type", documentType);
	const response = await fetch(DOCUMENTS_ROUTE, { method: "POST", body: form });
	if (!response.ok) throw await routeError(response, "Upload failed");
	return (await response.json()) as UploadedDocument;
}

/** Deletes one document. */
export async function deleteUploadedDocument(
	loanId: string,
	documentType: string,
): Promise<void> {
	const response = await fetch(
		`${DOCUMENTS_ROUTE}?loanId=${encodeURIComponent(loanId)}&type=${encodeURIComponent(documentType)}`,
		{ method: "DELETE" },
	);
	if (!response.ok) throw await routeError(response, "Delete failed");
}

/** A link that opens one document (the route redirects to a signed URL). */
export function documentViewPath(loanId: string, documentType: string): string {
	return `${DOCUMENTS_ROUTE}?loanId=${encodeURIComponent(loanId)}&type=${encodeURIComponent(documentType)}`;
}

/**
 * The backend refused a remark: remarks are appended to one column, and this
 * one wouldn't fit in what's left of it. Nothing was saved.
 */
export class RemarksTooLongError extends Error {
	constructor(readonly roomLeft: number) {
		super(`The remark is too long — the remarks have room for ${roomLeft} more characters.`);
		this.name = "RemarksTooLongError";
	}
}

/**
 * Saves some of an account's fields.
 *
 * POST /insolvency/modify/update-insolvency
 *
 * Only `userId` is required; a field left out keeps its value, and
 * `insolvencyRemarks` is added as a new line rather than replacing what's
 * there (RemarksTooLongError when it won't fit). Saving also
 * marks every loan the borrower's IC holds as STOP PAYMENT - INSOLVENCY,
 * except loans already SETTLED.
 *
 * Throws when nothing was saved: the backend refuses (INVALID_DATE,
 * INSOLVENCY_RECORD_NOT_FOUND …) with HTTP 200 and no details, so success is
 * read from the ROWS_UPDATED count rather than the status code.
 */
export async function updateInsolvency(
	update: InsolvencyUpdate,
	accessToken?: string,
): Promise<InsolvencyUpdateResult> {
	const result = await api.post<{
		ROWS_UPDATED?: number;
		LOANS_UPDATED?: number;
		LOANS_SETTLED_SKIPPED?: number;
		RECORDS?: InsolvencyRecordResponse[];
		/** Only on REMARKS_TOO_LONG: what the remarks column has room for. */
		ROOM_LEFT?: number;
	} | null>(`${BASE}/insolvency/modify/update-insolvency`, update, {
		accessToken,
	});

	if (typeof result?.ROOM_LEFT === "number") {
		throw new RemarksTooLongError(result.ROOM_LEFT);
	}
	if (typeof result?.ROWS_UPDATED !== "number") {
		throw new Error("The insolvency record was not saved.");
	}

	const saved =
		result.RECORDS?.find(
			(row) =>
				!update.entity ||
				text(row.ENTITY).toUpperCase() === update.entity.toUpperCase(),
		) ?? result.RECORDS?.[0];

	return {
		rowsUpdated: result.ROWS_UPDATED,
		loansUpdated: result.LOANS_UPDATED ?? 0,
		loansSettledSkipped: result.LOANS_SETTLED_SKIPPED ?? 0,
		record: saved ? toRecord(saved) : null,
	};
}
