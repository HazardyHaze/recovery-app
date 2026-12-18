/**
 * Insolvency Stage 1 documents in S3.
 *
 * One folder per loan — htdocs/insolvency/{loanId}/ in the shared
 * recals3buckets bucket — holding one PDF per document type, named after it:
 * "Cover Letter.pdf", "Bukti Hutang.pdf" … Re-uploading a type replaces it.
 * `app/api/insolvency-documents/route.ts` is what the UI calls.
 *
 * Server-only: importing this into a client component would bundle the AWS
 * credentials' environment reads into the browser.
 */

import {
	DeleteObjectCommand,
	GetObjectCommand,
	ListObjectsV2Command,
	PutObjectCommand,
	S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

/** Named as in the manual payment app's route, so one env file serves both. */
const BUCKET = process.env.AWS_BUCKET_NAME ?? "recals3buckets";

/**
 * recals3buckets lives in Singapore, not in AWS_REGION (Malaysia, where the
 * call recordings are) — S3 rejects a request sent to the wrong region's
 * endpoint, so this bucket gets its own setting.
 */
const REGION = process.env.AWS_BUCKET_REGION ?? "ap-southeast-1";

const PREFIX = "htdocs/insolvency/";

/** How long a view link stays valid. */
const VIEW_EXPIRES_IN_SECONDS = 15 * 60;

let client: S3Client | null = null;

function s3(): S3Client {
	if (!client) client = new S3Client({ region: REGION });
	return client;
}

/**
 * The object key for one document. Callers validate both parts: they become
 * an S3 key in a bucket shared with other systems.
 */
function keyFor(loanId: string, documentType: string): string {
	return `${PREFIX}${loanId}/${documentType}.pdf`;
}

/** The documents already stored for a loan, keyed by document type. */
export async function listDocuments(
	loanId: string,
): Promise<{ documentType: string; uploadedAt: string | null }[]> {
	const folder = `${PREFIX}${loanId}/`;
	const result = await s3().send(
		new ListObjectsV2Command({ Bucket: BUCKET, Prefix: folder }),
	);
	return (result.Contents ?? [])
		.filter((item) => item.Key?.toLowerCase().endsWith(".pdf"))
		.map((item) => ({
			documentType: item.Key!.slice(folder.length, -".pdf".length),
			uploadedAt: item.LastModified?.toISOString() ?? null,
		}));
}

/** Stores one document, replacing any earlier upload of the same type. */
export async function putDocument(
	loanId: string,
	documentType: string,
	body: Uint8Array,
): Promise<void> {
	await s3().send(
		new PutObjectCommand({
			Bucket: BUCKET,
			Key: keyFor(loanId, documentType),
			Body: body,
			ContentType: "application/pdf",
		}),
	);
}

/** A short-lived link to view one document in the browser. */
export function signDocumentUrl(loanId: string, documentType: string): Promise<string> {
	return getSignedUrl(
		s3(),
		new GetObjectCommand({
			Bucket: BUCKET,
			Key: keyFor(loanId, documentType),
			ResponseContentType: "application/pdf",
			ResponseContentDisposition: `inline; filename="${documentType}.pdf"`,
		}),
		{ expiresIn: VIEW_EXPIRES_IN_SECONDS },
	);
}

/** Removes one document. */
export async function deleteDocument(loanId: string, documentType: string): Promise<void> {
	await s3().send(
		new DeleteObjectCommand({ Bucket: BUCKET, Key: keyFor(loanId, documentType) }),
	);
}
