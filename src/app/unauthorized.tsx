import Link from "next/link";
import { LogInIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusPage } from "@/components/layout/status-page";

/**
 * Rendered by `unauthorized()` from next/navigation, which needs the
 * experimental `authInterrupts` flag in next.config.ts.
 *
 * Most signed-out traffic never reaches here — src/proxy.ts redirects it to
 * /signin first. This covers the narrower case of a session that exists but
 * lacks the role for a page, where a redirect to the login form would be
 * misleading: signing in again wouldn't grant the permission.
 */
export default function Unauthorized() {
	return (
		<StatusPage
			code="401"
			title="Not authorised"
			description="Your account doesn't have permission to view this page. If you think it should, contact your administrator."
		>
			<Button render={<Link href="/signin" />} nativeButton={false}>
				<LogInIcon data-icon="inline-start" />
				Sign in as another user
			</Button>
			<Button
				nativeButton={false}
				render={<Link href="/home" />}
				variant="outline"
			>
				Back to accounts
			</Button>
		</StatusPage>
	);
}
