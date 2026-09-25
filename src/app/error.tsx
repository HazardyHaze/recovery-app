"use client";

import { useEffect } from "react";
import Link from "next/link";
import { RotateCwIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusPage } from "@/components/layout/status-page";

/**
 * Catches render and data-fetch failures in every route below the root layout.
 *
 * Collections pages depend on several services at once, so the likeliest cause
 * is a transient backend failure — lead with retry rather than navigation.
 */
export default function Error({
	error,
	unstable_retry,
}: {
	error: Error & { digest?: string };
	// Next 16.2's replacement for `reset`: re-fetches as well as re-renders,
	// which `reset` alone would not do for a failed server fetch.
	unstable_retry: () => void;
}) {
	useEffect(() => {
		console.error("Unhandled page error", error);
	}, [error]);

	return (
		<StatusPage
			code="500"
			title="Something went wrong"
			description="We couldn't load this page. This is usually temporary — trying again often works."
		>
			<Button onClick={() => unstable_retry()}>
				<RotateCwIcon data-icon="inline-start" />
				Try again
			</Button>
			<Button
				nativeButton={false}
				render={<Link href="/home" />}
				variant="outline"
			>
				Back to accounts
			</Button>

			{/* The only handle support has on a server error: production hides the
			    message, but the digest matches a line in the server logs. */}
			{error.digest && (
				<p className="w-full pt-2 font-mono text-muted-foreground text-xs">
					Reference: {error.digest}
				</p>
			)}
		</StatusPage>
	);
}
