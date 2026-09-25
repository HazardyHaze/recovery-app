import { NextRequest, NextResponse } from "next/server";

const dialerApiUrl = process.env.DIALER_API_URL;
const dialerApiKey = process.env.DIALER_API_KEY;

/**
 * GET /api/dialer/collection-call/:callId
 *
 * Current status of a call. Polled by the vendor script while a call is live.
 *
 * Returns: { call_id, officer_id, customer_id, phone_number, status,
 *            started_at, answered_at, duration_seconds }
 *
 * Note `params` is awaited — Next 16 resolves route params asynchronously.
 */
export async function GET(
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
			`${dialerApiUrl}/collection-call/${encodeURIComponent(callId)}`,
			{
				method: "GET",
				headers: {
					Authorization: `Bearer ${dialerApiKey}`,
					"Content-Type": "application/json",
				},
				cache: "no-store",
			},
		);

		const text = await response.text();
		let payload: unknown;
		try {
			payload = text ? JSON.parse(text) : {};
		} catch {
			payload = { error: "Failed to fetch call status", details: text };
		}
		return NextResponse.json(payload, { status: response.status });
	} catch (error) {
		console.error("[Dialer call status] Proxy error:", error);
		return NextResponse.json(
			{
				error: "Internal Server Error",
				details: error instanceof Error ? error.message : "Unknown error",
			},
			{ status: 500 },
		);
	}
}
