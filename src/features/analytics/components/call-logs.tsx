"use client";

import { useMemo, useState } from "react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
	nextSort,
	sortRows,
	type SortState,
} from "@/components/ui/resizable-header";
import {
	CallLogTable,
	COLUMNS,
} from "@/features/analytics/components/call-log-table";
import {
	CALL_LOG_PAGE_SIZE,
	type CallLog,
} from "@/features/analytics/data";
import { RecordingPlayerBar } from "@/features/analytics/components/recording-player";
import { FILTERABLE_COLUMNS } from "@/features/analytics/filters";
import {
	applyFilters,
	EMPTY_FILTERS,
	type FilterState,
} from "@/hooks/use-data-filter";

type CallLogsProps = {
	/** Every call, newest first; null when the fetch failed. */
	logs: CallLog[] | null;
};

export function CallLogs({ logs }: CallLogsProps) {
	const [page, setPage] = useState(1);
	const [search, setSearch] = useState("");
	const [filters, setFilters] = useState<FilterState>(EMPTY_FILTERS);
	// Null, not a default: `api.ts` already returns newest-first, and that order
	// is not reproducible by any column sort once a click has replaced it.
	const [sort, setSort] = useState<SortState>(null);

	const all = useMemo(() => logs ?? [], [logs]);

	// Filtered client-side: the endpoint takes no parameters at all, so every
	// narrowing happens in memory over the one response.
	const term = search.trim().toLowerCase();
	const searched = useMemo(
		() =>
			term
				? all.filter(
						(row) =>
							row.officer.toLowerCase().includes(term) ||
							row.phoneNumber.toLowerCase().includes(term) ||
							(row.customerName ?? "").toLowerCase().includes(term),
					)
				: all,
		[all, term],
	);

	// Column filters narrow further — search and filters compose rather than
	// override, so a term inside a filtered set behaves as expected.
	const filtered = useMemo(
		() => applyFilters(searched, filters, FILTERABLE_COLUMNS),
		[searched, filters],
	);

	// Ordered before paging, so a sort spans the whole filtered set rather than
	// rearranging the rows currently in view.
	const ordered = useMemo(
		() => sortRows(filtered, COLUMNS, sort),
		[filtered, sort],
	);

	const total = ordered.length;
	const pageCount = Math.max(1, Math.ceil(total / CALL_LOG_PAGE_SIZE));
	// Clamped: deleting the search term can leave `page` past the last page.
	const safePage = Math.min(page, pageCount);
	const pageLogs = ordered.slice(
		(safePage - 1) * CALL_LOG_PAGE_SIZE,
		safePage * CALL_LOG_PAGE_SIZE,
	);

	return (
		// A definite height so the body can scroll internally and the sticky header
		// has something to stick to — the page scroller above would otherwise let
		// the card grow to 50 rows tall.
		<Card className="flex h-[40rem] flex-col gap-0 py-0">
			<CardHeader className="flex flex-row items-center justify-between gap-2 border-b py-3">
				<h2 className="text-sm font-semibold">
					Call Logs{" "}
					<span className="text-muted-foreground tabular-nums">
						({total.toLocaleString()})
					</span>
				</h2>
			</CardHeader>

			<CardContent className="flex min-h-0 flex-1 flex-col gap-3 p-4">
				<CallLogTable
					logs={pageLogs}
					total={total}
					page={safePage}
					pageCount={pageCount}
					onPageChange={setPage}
					search={search}
					onSearchChange={(next) => {
						setSearch(next);
						setPage(1);
					}}
					hasError={logs === null}
					filters={filters}
					onFiltersChange={(next) => {
						setFilters(next);
						setPage(1);
					}}
					// Unfiltered, so the panel's dropdowns keep offering every value in
					// the log rather than narrowing as rules are added.
					allRows={all}
					sort={sort}
					onSortChange={(key) => {
						setSort((current) => nextSort(current, key));
						// The row that was on this page is somewhere else under a
						// different order.
						setPage(1);
					}}
				/>
			</CardContent>

			{/* Fixed-position, so where it sits in the tree doesn't matter; it lives
			    here so leaving the table unmounts it and stops playback. */}
			<RecordingPlayerBar />
		</Card>
	);
}
