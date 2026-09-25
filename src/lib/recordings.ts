/**
 * Call-recording storage — resolving an object key to a playable URL.
 *
 * Recordings live in a private S3 bucket, so the call log's RECORDING_URL is an
 * object *key* (`collectiondialer-recording/<officer>_<uuid>_<epoch>.wav`),
 * not something a browser can fetch. This module signs a short-lived GET for
 * one; `app/api/recordings/route.ts` is what the UI actually calls.
 *
 * Server-only: importing this into a client component would bundle the AWS
 * credentials' environment reads into the browser.
 */

import { GetObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { RECORDINGS_BUCKET } from "@/lib/recording-key";

/** Overridable per environment, e.g. a staging bucket. */
const BUCKET = process.env.RECORDINGS_BUCKET ?? RECORDINGS_BUCKET;

/** Malaysia (Kuala Lumpur), where the recordings bucket lives. */
const REGION = process.env.AWS_REGION ?? "ap-southeast-5";

/**
 * How long a signed link stays valid. Long enough to start playback and scrub
 * back and forth, short enough that a copied URL is not a lasting leak.
 */
const EXPIRES_IN_SECONDS = 15 * 60;

/**
 * Lazily constructed so a missing credential is an error at play time — with a
 * message naming what is absent — rather than at import time, which would take
 * down every route that happens to pull this module in.
 */
let client: S3Client | null = null;

function s3(): S3Client {
	if (!client) client = new S3Client({ region: REGION });
	return client;
}

/**
 * A time-limited URL the browser can GET for one recording.
 *
 * Credentials stay on the server: the browser only ever sees the signed link,
 * and the bucket itself stays private.
 */
export function signRecordingUrl(key: string): Promise<string> {
	return getSignedUrl(
		s3(),
		new GetObjectCommand({
			Bucket: BUCKET,
			Key: key,
			// Names the download and marks it as audio, so a browser that cannot
			// play .wav inline saves it with a sensible filename instead of the
			// full key.
			ResponseContentType: "audio/wav",
			ResponseContentDisposition: `inline; filename="${key.split("/").pop()}"`,
		}),
		{ expiresIn: EXPIRES_IN_SECONDS },
	);
}
