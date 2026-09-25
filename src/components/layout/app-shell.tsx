import { getServerSession } from "next-auth";
import { cn } from "@/lib/utils";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { AppHeader } from "@/components/layout/app-header";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { DialerScripts } from "@/components/layout/dialer-scripts";
import { authOptions } from "@/lib/auth";
import { getNewCaseCount } from "@/features/new-case/api";

/**
 * App chrome, and the one place the sidebar's nav counts are fetched.
 *
 * The counts live here rather than in the sidebar because that is a client
 * component on every page: fetching there would mean a request per navigation
 * and a badge that pops in after paint. `getNewCaseCount` revalidates, so the
 * cost across a session is one call a minute rather than one per page.
 */
export async function AppShell({ children }: { children: React.ReactNode }) {
	const session = await getServerSession(authOptions);

	// Null on failure, which hides the badge rather than showing a wrong number.
	const newCase = await getNewCaseCount(session?.accessToken);

	return (
		<SidebarProvider
			className={cn(
				"[--app-wrapper-max-width:none]",
				"[--app-header-height:3rem]"
			)}
		>
			{/* Loads the vendor dialer only for collectors — see the component. */}
			<DialerScripts />
			<AppSidebar badges={{ newCase }} />
			{/* h-svh matches the fixed sidebar; min-h-0 lets the content area below
			    shrink so pages can scroll internally instead of past the viewport. */}
			<SidebarInset className="h-svh min-h-0 overflow-hidden bg-muted dark:bg-background">
				<AppHeader />
				<div
					className={cn(
						// overflow-auto so long pages (dashboard, analytics) scroll here;
						// pages that manage their own scrolling just never overflow.
						// scrollbar-thin: this is the page scroller, not html, so the
						// app-wide rule on <html> doesn't reach it.
						"scrollbar-thin flex min-h-0 flex-1 flex-col overflow-auto p-4 md:p-6",
						"mx-auto w-full max-w-(--app-wrapper-max-width)"
					)}
				>
					{children}
				</div>
			</SidebarInset>
		</SidebarProvider>
	);
}
