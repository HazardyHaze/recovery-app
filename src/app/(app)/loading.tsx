import { Skeleton } from "@/components/ui/skeleton";

/**
 * Shown in the content area the moment a page link is clicked, while that
 * page's data loads on the server — so a click answers at once instead of
 * leaving the old page on screen. The sidebar and header stay as they are.
 *
 * A generic page shape (toolbar, then table rows), close enough to the list
 * pages that most of them settle in without a jump.
 */
export default function Loading() {
	return (
		<div className="flex min-h-0 flex-1 flex-col gap-4" aria-busy="true" aria-live="polite">
			<span className="sr-only">Loading…</span>
			<div className="flex items-center gap-3">
				<Skeleton className="h-9 w-64" />
				<Skeleton className="h-9 w-24" />
				<Skeleton className="ml-auto h-9 w-32" />
			</div>
			<div className="flex min-h-0 flex-1 flex-col gap-2 rounded-xl border bg-card p-4">
				<Skeleton className="h-6 w-full" />
				{Array.from({ length: 10 }, (_, index) => (
					<Skeleton key={index} className="h-9 w-full opacity-70" />
				))}
			</div>
		</div>
	);
}
