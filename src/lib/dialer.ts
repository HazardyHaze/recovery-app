/**
 * Thin typed accessor for the vendor-hosted Collection Dialer.
 *
 * All JsSIP/WebRTC/audio handling lives on the dialer server. The vendor's
 * `dialer.js` (loaded by <DialerScripts />) exposes a global `CollectionDialer`
 * and drives everything itself — it calls our /api/dialer/* proxy routes
 * without an Authorization header; the proxy adds the Bearer key server-side.
 *
 * We only need to: place a call, hang up, send DTMF tones, and subscribe to
 * status changes.
 */

/** Status values pushed by CollectionDialer.onStatusChange. */
export type DialerStatus =
	| "ready"
	| "ringing"
	| "in_progress"
	| "completed"
	| "failed"
	| "disconnected";

/** Shape of the global exposed by the vendor dialer.js. */
export interface CollectionDialerApi {
	call: (
		officerId: string,
		customerId: string,
		phoneNumber: string,
		customerName: string,
	) => Promise<void>;
	hangup: () => Promise<void>;
	/** Sends one DTMF tone on the live call: '0'-'9', '*' or '#'. */
	sendDTMF: (digit: string) => void;
	onStatusChange: (cb: (status: DialerStatus) => void) => void;
}

declare global {
	interface Window {
		CollectionDialer?: CollectionDialerApi;
		COLLECTION_DIALER_CONFIG?: {
			apiBaseUrl: string;
			/** Officer's email, so dialer.js registers the SIP contact as that agent. */
			officerId?: string | null;
		};
	}
}

/** Returns the CollectionDialer global once dialer.js has loaded, else null. */
export function getCollectionDialer(): CollectionDialerApi | null {
	return (typeof window !== "undefined" && window.CollectionDialer) || null;
}

/**
 * Resolves the CollectionDialer global, waiting up to `timeoutMs` for
 * dialer.js to finish loading — the script tags load async after the page.
 */
export function waitForCollectionDialer(
	timeoutMs = 10000,
): Promise<CollectionDialerApi> {
	return new Promise((resolve, reject) => {
		const existing = getCollectionDialer();
		if (existing) return resolve(existing);

		const start = Date.now();
		const id = setInterval(() => {
			const dialer = getCollectionDialer();
			if (dialer) {
				clearInterval(id);
				resolve(dialer);
			} else if (Date.now() - start > timeoutMs) {
				clearInterval(id);
				reject(new Error("CollectionDialer script did not load"));
			}
		}, 200);
	});
}
