import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { putReceipt } from "@/lib/receipts";

/** Entities a manual payment can belong to. */
const ENTITIES = new Set(["JP", "KWW", "JADI", "AIMD"]);

/** Largest receipt accepted, in bytes — matches the drawer's own check. */
const MAX_BYTES = 10 * 1024 * 1024;

/** D_NO: digits, letters and dashes only, e.g. "250-023856". */
const D_NO_PATTERN = /^[A-Za-z0-9-]{1,20}$/;

/**
 * The receipt's file name, as the manual payment page builds it:
 * {receiptDate}_{amount}_{ic}_{name}_{createdMs}.pdf. No slashes or dots
 * beyond the extension, so it can't climb out of its folder.
 */
const FILE_NAME_PATTERN = /^[A-Za-z0-9_.-]{1,200}\.pdf$/;

/**
 * POST /api/receipts — multipart form: file, entity, dNo, fileName.
 *
 * Stores a manual payment's receipt PDF in S3 under
 * htdocs/manual_payment/{entity}/{dNo}/{fileName}.
 *
 * Uploaded through this server rather than to a presigned URL from the
 * browser: the bucket is shared, and a direct browser upload would need its
 * CORS rules opened to this app's origin. Going through here also lets the
 * type, size and path be checked before anything is written.
 *
 * `src/proxy.ts` exempts `/api` from the route guard, so the session is checked
 * here — without it, anyone could write into the bucket.
 */
export async function POST(request: NextRequest) {
	const session = await getServerSession(authOptions);
	if (!session) {
		return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
	}

	let form: FormData;
	try {
		form = await request.formData();
	} catch {
		return NextResponse.json({ error: "Expected a multipart form" }, { status: 400 });
	}

	const file = form.get("file");
	const entity = String(form.get("entity") ?? "").trim().toUpperCase();
	const dNo = String(form.get("dNo") ?? "").trim();
	const fileName = String(form.get("fileName") ?? "").trim();

	if (!(file instanceof Blob) || file.size === 0) {
		return NextResponse.json({ error: "Missing file" }, { status: 400 });
	}
	if (file.size > MAX_BYTES) {
		return NextResponse.json({ error: "File is over 10 MB" }, { status: 413 });
	}
	if (!ENTITIES.has(entity)) {
		return NextResponse.json({ error: "Invalid entity" }, { status: 400 });
	}
	if (!D_NO_PATTERN.test(dNo)) {
		return NextResponse.json({ error: "Invalid D_NO" }, { status: 400 });
	}
	if (!FILE_NAME_PATTERN.test(fileName)) {
		return NextResponse.json({ error: "Invalid file name" }, { status: 400 });
	}

	const body = new Uint8Array(await file.arrayBuffer());
	// Checked by content, not just the browser's MIME type: every PDF starts
	// with "%PDF", and a renamed image or document does not.
	const isPdf =
		body[0] === 0x25 && body[1] === 0x50 && body[2] === 0x44 && body[3] === 0x46;
	if (!isPdf) {
		return NextResponse.json({ error: "File is not a PDF" }, { status: 400 });
	}

	try {
		const key = await putReceipt({ entity, dNo, fileName, body });
		return NextResponse.json({ key });
	} catch (error) {
		console.error("[Receipts] Could not store receipt", entity, dNo, fileName, error);
		return NextResponse.json(
			{
				error: "Could not store the receipt",
				details: error instanceof Error ? error.message : "Unknown error",
			},
			{ status: 500 },
		);
	}
}
