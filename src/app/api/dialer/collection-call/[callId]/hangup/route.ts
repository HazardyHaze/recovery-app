import { NextRequest, NextResponse } from "next/server";

const dialerApiUrl = process.env.DIALER_API_URL;
const dialerApiKey = process.env.DIALER_API_KEY;

/**
 * POST /api/dialer/collection-call/:callId/hangup
 *
 * Ends a live call. Called by the vendor script when the user hangs up.
 */
export async function POST(
	_request: NextRequest,
	{ params }: { params: Promise<{ callId: string }> },
) {
	if (!dialerApiUrl || !dialerApiKey) {
		return NextResponse.json(
			{ error: "Dialer API not configured" },
			{ status: 500 },
		);
	}

	try {
		const { callId } = await params;

		const response = await fetch(
			`${dialerApiUrl}/collection-call/${encodeURIComponent(callId)}/hangup`,
			{
				method: "POST",
				headers: {
					Authorization: `Bearer ${dialerApiKey}`,
					"Content-Type": "application/json",
				},
			},
		);

		const text = await response.text();
		let payload: unknown;
		try {
			payload = text ? JSON.parse(text) : {};
		} catch {
			payload = { error: "Failed to hang up", details: text };
		}
		return NextResponse.json(payload, { status: response.status });
	} catch (error) {
		console.error("[Dialer hangup] Proxy error:", error);
		return NextResponse.json(
			{
				error: "Internal Server Error",
				details: error instanceof Error ? error.message : "Unknown error",
			},
			{ status: 500 },
		);
	}
}
