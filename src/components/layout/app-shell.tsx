import { Suspense } from "react";
import { cn } from "@/lib/utils";
import { getSession } from "@/lib/session";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { AppHeader } from "@/components/layout/app-header";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { DialerScripts } from "@/components/layout/dialer-scripts";
import { HeaderSlotProvider } from "@/components/layout/header-slot";
import { getNewCaseCount } from "@/features/home/api";

/**
 * App chrome: sidebar, header and the scrolling content area.
 *
 * Rendered once by the (app) layout, which stays mounted while the user moves
 * between pages — so the chrome, the dialer scripts and the nav counts are
 * set up once per visit instead of on every click, and only the content area
 * changes (showing the layout's loading state while the next page loads).
 *
 * Nothing here waits on the network: the sidebar draws at once without its
 * counts and is swapped for the counted one when they arrive.
 */
export function AppShell({ children }: { children: React.ReactNode }) {
	return (
		<SidebarProvider
			className={cn(
				"[--app-wrapper-max-width:none]",
				"[--app-header-height:3rem]"
			)}
		>
			{/* Loads the vendor dialer only for collectors — see the component. */}
			<DialerScripts />
			<Suspense fallback={<AppSidebar />}>
				<SidebarWithCounts />
			</Suspense>
			{/* h-svh matches the fixed sidebar; min-h-0 lets the content area below
			    shrink so pages can scroll internally instead of past the viewport. */}
			<SidebarInset className="h-svh min-h-0 overflow-hidden bg-muted dark:bg-background">
				<HeaderSlotProvider>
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
				</HeaderSlotProvider>
			</SidebarInset>
		</SidebarProvider>
	);
}

/**
 * The sidebar with its nav counts — the one place they're fetched. Streamed in
 * behind the count-less sidebar, so a slow count never holds up the page.
 *
 * `getNewCaseCount` asks list-of-cases/page for today's TOTAL only — cheap now,
 * but still a backend round trip, so it stays out of every page's critical path.
 */
async function SidebarWithCounts() {
	const session = await getSession();
	// Null on failure, which hides the badge rather than showing a wrong number.
	const newCase = await getNewCaseCount(session?.accessToken);
	return <AppSidebar badges={{ newCase }} />;
}
