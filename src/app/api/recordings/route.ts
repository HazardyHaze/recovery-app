import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { isRecordingKey } from "@/lib/recording-key";
import { signRecordingUrl } from "@/lib/recordings";

/**
 * GET /api/recordings?key=collectiondialer-recording/<file>.wav
 *
 * Redirects to a short-lived signed URL for one call recording. Proxying is
 * required here rather than linking S3 directly: the bucket is private, and
 * signing needs AWS credentials that must not reach the browser.
 *
 * The key rides as a query parameter, not a path segment — keys contain slashes,
 * which a `[key]` segment would split into separate params.
 *
 * `src/proxy.ts` exempts `/api` from the route guard, so the session is checked
 * here. Without it this would be an unauthenticated download endpoint for every
 * recorded call.
 */
export async function GET(request: NextRequest) {
	const session = await getServerSession(authOptions);
	if (!session) {
		return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
	}

	const key = request.nextUrl.searchParams.get("key");
	if (!key) {
		return NextResponse.json({ error: "Missing key" }, { status: 400 });
	}

	// Validated against the recordings prefix: the key comes from a response
	// body, and an unchecked value would let a crafted one sign a GET for any
	// object in the bucket.
	if (!isRecordingKey(key)) {
		return NextResponse.json({ error: "Invalid key" }, { status: 400 });
	}

	try {
		const url = await signRecordingUrl(key);
		// 307, not 302: keeps the method and, more importantly, marks the redirect
		// as non-cacheable so a stale signed URL is never replayed from a cache.
		return NextResponse.redirect(url, 307);
	} catch (error) {
		console.error("[Recordings] Could not sign recording URL", key, error);
		return NextResponse.json(
			{
				error: "Could not load recording",
				details: error instanceof Error ? error.message : "Unknown error",
			},
			{ status: 500 },
		);
	}
}
