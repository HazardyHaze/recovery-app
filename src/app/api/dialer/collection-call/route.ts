import { NextRequest, NextResponse } from "next/server";

const dialerApiUrl = process.env.DIALER_API_URL;
const dialerApiKey = process.env.DIALER_API_KEY;

/**
 * POST /api/dialer/collection-call
 *
 * Starts a collection call. Proxied rather than called directly so the Bearer
 * key stays server-side and the browser never sees it.
 *
 * Body: { officer_id, customer_id, phone_number }
 * Returns: { call_id, status, phone_number }
 */
export async function POST(request: NextRequest) {
	if (!dialerApiUrl || !dialerApiKey) {
		return NextResponse.json(
			{ error: "Dialer API not configured" },
			{ status: 500 },
		);
	}

	try {
		const body = await request.json();

		const response = await fetch(`${dialerApiUrl}/collection-call`, {
			method: "POST",
			headers: {
				Authorization: `Bearer ${dialerApiKey}`,
				"Content-Type": "application/json",
			},
			body: JSON.stringify(body),
		});

		const text = await response.text();
		if (!response.ok) {
			console.error(
				`[Dialer collection-call] ${response.status} — ${text}`,
			);
		}

		// Pass the upstream body through verbatim so the client can read
		// structured errors (e.g. 409 customer_already_in_call and its call_id),
		// and preserve the status — the dialer returns 201 on success.
		let payload: unknown;
		try {
			payload = text ? JSON.parse(text) : {};
		} catch {
			payload = { error: "Failed to start call", details: text };
		}
		return NextResponse.json(payload, { status: response.status });
	} catch (error) {
		console.error("[Dialer collection-call] Proxy error:", error);
		return NextResponse.json(
			{
				error: "Internal Server Error",
				details: error instanceof Error ? error.message : "Unknown error",
			},
			{ status: 500 },
		);
	}
}
