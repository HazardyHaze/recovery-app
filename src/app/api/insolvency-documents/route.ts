import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import {
	deleteDocument,
	listDocuments,
	putDocument,
	signDocumentUrl,
} from "@/lib/insolvency-documents";
import { DOCUMENT_TYPES } from "@/features/insolvency/data";

/**
 * Insolvency Stage 1 documents — htdocs/insolvency/{loanId}/{type}.pdf.
 *
 *   GET    ?loanId=…            → the documents stored for the loan
 *   GET    ?loanId=…&type=…     → redirect to a short-lived link to view one
 *   POST   form: file, loanId, type  → upload (replaces the same type)
 *   DELETE ?loanId=…&type=…     → remove one
 *
 * Every request needs a session — `src/proxy.ts` exempts /api from the route
 * guard — and the loan id and type are checked before they become an S3 key,
 * since the bucket is shared with other systems.
 */

/** Largest document accepted, in bytes — matches the page's own check. */
const MAX_BYTES = 10 * 1024 * 1024;

/** Loan ids are digits, letters and dashes. */
const LOAN_ID_PATTERN = /^[A-Za-z0-9_-]{1,40}$/;

const TYPES = new Set<string>(DOCUMENT_TYPES);

function bad(message: string, status = 400) {
	return NextResponse.json({ error: message }, { status });
}

/**
 * A storage failure, with the AWS error's name and message as `details` — as
 * /api/receipts does — so a failure on a deployed server can be read from the
 * browser's network tab: CredentialsProviderError means the server has no AWS
 * keys, AccessDenied that its keys can't reach htdocs/insolvency/.
 */
function storageFailed(message: string, error: unknown) {
	const details =
		error instanceof Error ? `${error.name}: ${error.message}` : "Unknown error";
	return NextResponse.json({ error: message, details }, { status: 500 });
}

/** The session check and the two parameters every action needs. */
async function readTarget(
	loanId: string | null,
	type: string | null,
	needType: boolean,
): Promise<{ loanId: string; type: string } | NextResponse> {
	const session = await getServerSession(authOptions);
	if (!session) return bad("Unauthorized", 401);
	if (!loanId || !LOAN_ID_PATTERN.test(loanId)) return bad("Invalid loan id");
	if (needType && (!type || !TYPES.has(type))) return bad("Invalid document type");
	return { loanId, type: type ?? "" };
}

export async function GET(request: NextRequest) {
	const params = request.nextUrl.searchParams;
	const type = params.get("type");
	const target = await readTarget(params.get("loanId"), type, type !== null);
	if (target instanceof NextResponse) return target;

	try {
		if (type) {
			// A redirect, not the link itself: the page opens this URL in a new
			// tab, and a fresh link is signed every time it's opened.
			return NextResponse.redirect(
				await signDocumentUrl(target.loanId, target.type),
				307,
			);
		}
		const documents = await listDocuments(target.loanId);
		return NextResponse.json(documents.filter((doc) => TYPES.has(doc.documentType)));
	} catch (error) {
		console.error("[Insolvency documents] read failed", target.loanId, type, error);
		return storageFailed("Could not read the documents", error);
	}
}

export async function POST(request: NextRequest) {
	let form: FormData;
	try {
		form = await request.formData();
	} catch {
		return bad("Expected a multipart form");
	}

	const target = await readTarget(
		String(form.get("loanId") ?? "").trim(),
		String(form.get("type") ?? "").trim(),
		true,
	);
	if (target instanceof NextResponse) return target;

	const file = form.get("file");
	if (!(file instanceof Blob) || file.size === 0) return bad("Missing file");
	if (file.size > MAX_BYTES) return bad("File is over 10 MB", 413);

	const body = new Uint8Array(await file.arrayBuffer());
	// Checked by content: every PDF starts with "%PDF".
	const isPdf =
		body[0] === 0x25 && body[1] === 0x50 && body[2] === 0x44 && body[3] === 0x46;
	if (!isPdf) return bad("File is not a PDF");

	try {
		await putDocument(target.loanId, target.type, body);
		return NextResponse.json({ documentType: target.type, uploadedAt: new Date().toISOString() });
	} catch (error) {
		console.error("[Insolvency documents] upload failed", target.loanId, target.type, error);
		return storageFailed("Could not store the document", error);
	}
}

export async function DELETE(request: NextRequest) {
	const params = request.nextUrl.searchParams;
	const target = await readTarget(params.get("loanId"), params.get("type"), true);
	if (target instanceof NextResponse) return target;

	try {
		await deleteDocument(target.loanId, target.type);
		return NextResponse.json({ deleted: target.type });
	} catch (error) {
		console.error("[Insolvency documents] delete failed", target.loanId, target.type, error);
		return storageFailed("Could not delete the document", error);
	}
}
