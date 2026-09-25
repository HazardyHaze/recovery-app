"use client";

import { useEffect, useState } from "react";
import Script from "next/script";
import { useSession } from "next-auth/react";

/** Vendor-hosted Collection Dialer scripts (jssip.min.js + dialer.js). */
const DIALER_SCRIPT_BASE = "https://api.recal.my/recal1_2/service-dialer";

/** Only these roles may place calls, so only they register with Asterisk. */
const COLLECTOR_ROLES = ["JP_RECOVERY", "ADMIN"];

/**
 * Loads the vendor dialer scripts — but only for users who can place calls.
 *
 * Loading these app-wide would make every user open a SIP WebSocket to
 * Asterisk on page load, flooding it with connections and hitting its contact
 * limit. Scoping to collectors keeps connections to active officers.
 *
 * Two ordering rules the vendor scripts require, both enforced here:
 *  1. `window.COLLECTION_DIALER_CONFIG` must exist BEFORE dialer.js runs, so it
 *     routes through our proxy instead of hitting the dialer over http://
 *     (which an HTTPS page blocks).
 *  2. jssip.min.js must finish loading BEFORE dialer.js, or dialer.js logs
 *     "JsSIP not loaded". They are chained rather than loaded together.
 */
export function DialerScripts() {
	const { data: session } = useSession();
	const [jssipLoaded, setJssipLoaded] = useState(false);

	const roles = session?.user?.roles ?? [];
	const isCollector = roles.some((role) => COLLECTOR_ROLES.includes(role));
	const officerId = session?.user?.email ?? null;

	// Set imperatively rather than via a beforeInteractive <Script>, which only
	// works in the root layout.
	useEffect(() => {
		if (!isCollector || typeof window === "undefined") return;
		window.COLLECTION_DIALER_CONFIG = {
			apiBaseUrl: "/api/dialer",
			officerId,
		};
	}, [isCollector, officerId]);

	// Not a collector → never load JsSIP, never register with Asterisk.
	if (!isCollector) return null;

	return (
		<>
			{/* 1. JsSIP first. dialer.js is mounted only once this has loaded. */}
			<Script
				src={`${DIALER_SCRIPT_BASE}/jssip-script`}
				strategy="afterInteractive"
				onLoad={() => setJssipLoaded(true)}
			/>
			{jssipLoaded ? (
				<Script
					src={`${DIALER_SCRIPT_BASE}/dialer-script`}
					strategy="afterInteractive"
				/>
			) : null}
		</>
	);
}
