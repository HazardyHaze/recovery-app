/**
 * What counts as a call-recording object key.
 *
 * Separate from `lib/recordings.ts` on purpose: that module imports the AWS SDK,
 * and both the feature's api.ts and the route handler need this check without
 * dragging the SDK along with it. Dependency-free, like `lib/utils.ts`.
 */

/** Bucket holding every collection-dialer recording. */
export const RECORDINGS_BUCKET = "aicity-call-recordings";

/**
 * Keys must sit under this prefix.
 *
 * The key arrives from a response body and is interpolated into an S3 request,
 * so it is treated as untrusted input: without this check, a crafted value
 * could sign a GET for any object in the bucket.
 */
export const RECORDING_KEY_PREFIX = "collectiondialer-recording/";

/**
 * True when `key` is a recording this app is allowed to sign for.
 *
 * Rejects traversal segments as well as checking the prefix — S3 keys are
 * opaque strings where "a/../b" is a literal key rather than a path, but the
 * value may also reach a filesystem or a URL parser elsewhere, and a key that
 * needs those segments is not one of ours either way.
 */
export function isRecordingKey(key: string): boolean {
	if (!key.startsWith(RECORDING_KEY_PREFIX)) return false;
	if (key.includes("..") || key.includes("\\")) return false;
	// A trailing slash is a folder, and a key is expected to name an audio file.
	return key.length > RECORDING_KEY_PREFIX.length && !key.endsWith("/");
}
