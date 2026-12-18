/**
 * Manual-payment receipt storage — writing a receipt PDF to S3.
 *
 * Receipts sit in the shared `recals3buckets` bucket under
 * `htdocs/manual_payment/{ENTITY}/{D_NO}/`, the same place the manual payment
 * page saves them, so Finance finds a receipt whichever app recorded it.
 * `app/api/receipts/route.ts` is what the UI calls.
 *
 * Server-only: importing this into a client component would bundle the AWS
 * credentials' environment reads into the browser.
 */

import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";

/** Named as in the manual payment app's route, so one env file serves both. */
const BUCKET = process.env.AWS_BUCKET_NAME ?? "recals3buckets";

/**
 * recals3buckets lives in Singapore, not in AWS_REGION (Malaysia, where the
 * call recordings are) — S3 rejects a request sent to the wrong region's
 * endpoint, so this bucket gets its own setting.
 */
const REGION = process.env.AWS_BUCKET_REGION ?? "ap-southeast-1";

/** Where every receipt goes; the entity and D_NO folders follow. */
export const RECEIPT_PREFIX = "htdocs/manual_payment/";

/**
 * Lazily constructed so a missing credential is an error at upload time,
 * rather than at import time for every route that pulls this module in.
 */
let client: S3Client | null = null;

function s3(): S3Client {
	if (!client) client = new S3Client({ region: REGION });
	return client;
}

/**
 * Stores one receipt and returns its object key.
 *
 * The caller validates every part: they become an S3 key, so an unchecked
 * value could write anywhere in a bucket shared with other systems.
 */
export async function putReceipt({
	entity,
	dNo,
	fileName,
	body,
}: {
	entity: string;
	dNo: string;
	fileName: string;
	body: Uint8Array;
}): Promise<string> {
	const key = `${RECEIPT_PREFIX}${entity}/${dNo}/${fileName}`;
	await s3().send(
		new PutObjectCommand({
			Bucket: BUCKET,
			Key: key,
			Body: body,
			ContentType: "application/pdf",
		}),
	);
	return key;
}
