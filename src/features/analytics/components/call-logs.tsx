"use client";

import { useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { cn } from "@/lib/utils";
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
	ALL_DATES,
	CALL_LOG_PAGE_SIZE,
	callDay,
	dateFilterBounds,
	type CallDateFilter,
	type CallLog,
} from "@/features/analytics/data";
import { getCallLogPage, MAX_CALL_LOG_PAGES } from "@/features/analytics/api";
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
	/**
	 * Fills the rest of the page instead of a fixed height — for Call
	 * Analytics, where the log is the page. Elsewhere it sits among other
	 * sections at its usual size.
	 */
	fill?: boolean;
	/** Shown at the right of the "Call Logs" header, e.g. Calls per Officer. */
	headerAction?: React.ReactNode;
	/**
	 * `logs` is only the newest page of the whole log (Call Analytics): when
	 * the date filter reaches further back, older pages are fetched until the
	 * chosen dates are covered. Off for a log that is already complete.
	 */
	loadsOlder?: boolean;
};

export function CallLogs({
	logs,
	fill = false,
	headerAction,
	loadsOlder = false,
}: CallLogsProps) {
	const { data: session } = useSession();
	const accessToken = session?.accessToken;
	const [page, setPage] = useState(1);
	const [search, setSearch] = useState("");
	const [filters, setFilters] = useState<FilterState>(EMPTY_FILTERS);
	// Null, not a default: `api.ts` already returns newest-first, and that order
	// is not reproducible by any column sort once a click has replaced it.
	const [sort, setSort] = useState<SortState>(null);
	const [dateFilter, setDateFilter] = useState<CallDateFilter>(ALL_DATES);

	// Older calls fetched for the date filter: page 0 is `logs` itself.
	const [older, setOlder] = useState<{
		logs: CallLog[];
		nextPage: number;
		done: boolean;
		failed: boolean;
	}>({ logs: [], nextPage: 1, done: !loadsOlder, failed: false });

	const all = useMemo(() => {
		const base = logs ?? [];
		if (older.logs.length === 0) return base;
		// Pages are read by offset while new calls keep arriving, so one call can
		// turn up on two pages; keep the first.
		const seen = new Set(base.map((row) => row.id));
		return [...base, ...older.logs.filter((row) => !seen.has(row.id))];
	}, [logs, older.logs]);

	const bounds = dateFilterBounds(dateFilter);
	// The oldest day loaded; calls on it may continue on the next page.
	const stamped = all.map((row) => row.createdAtMs).filter((ms) => ms > 0);
	const oldestDay = stamped.length ? callDay(Math.min(...stamped)) : null;
	const needsOlder =
		loadsOlder &&
		logs !== null &&
		bounds !== null &&
		!older.done &&
		!older.failed &&
		older.nextPage < MAX_CALL_LOG_PAGES &&
		oldestDay !== null &&
		bounds.from <= oldestDay;

	// Reads one older page at a time while the filter still reaches past what
	// is loaded; each page that lands re-runs this until it doesn't.
	useEffect(() => {
		if (!needsOlder || !accessToken) return;
		let active = true;
		getCallLogPage(older.nextPage, accessToken)
			.then((result) => {
				if (!active) return;
				setOlder((current) => ({
					logs: [...current.logs, ...result.logs],
					nextPage: current.nextPage + 1,
					done: result.last,
					failed: false,
				}));
			})
			.catch((error) => {
				console.error("Could not load older call logs", error);
				if (active) setOlder((current) => ({ ...current, failed: true }));
			});
		return () => {
			active = false;
		};
	}, [needsOlder, older.nextPage, accessToken]);

	// Why the dates shown might be incomplete, beside the filters.
	const reachesPast = Boolean(loadsOlder && bounds && oldestDay && bounds.from < oldestDay);
	const status = needsOlder
		? "Loading older calls…"
		: reachesPast && older.failed
			? "Couldn't load older calls — refresh to try again."
			: reachesPast && !older.done
				? `Only calls back to ${oldestDay} are loaded.`
				: undefined;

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

	// Then the date filter, by Malaysian calendar day.
	const fromDay = bounds?.from;
	const toDay = bounds?.to;
	const dated = useMemo(
		() =>
			fromDay && toDay
				? searched.filter((row) => {
						if (row.createdAtMs <= 0) return false;
						const day = callDay(row.createdAtMs);
						return day >= fromDay && day <= toDay;
					})
				: searched,
		[searched, fromDay, toDay],
	);

	// Column filters narrow further — search and filters compose rather than
	// override, so a term inside a filtered set behaves as expected.
	const filtered = useMemo(
		() => applyFilters(dated, filters, FILTERABLE_COLUMNS),
		[dated, filters],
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
		// Filling, it still keeps a usable minimum on a short screen, where the
		// page scrolls instead.
		<Card
			className={cn(
				"flex flex-col gap-0 py-0",
				fill ? "min-h-[28rem] flex-1" : "h-[40rem]",
			)}
		>
			<CardHeader className="flex flex-row items-center justify-between gap-2 border-b py-3">
				<h2 className="text-sm font-semibold">
					Call Logs{" "}
					<span className="text-muted-foreground tabular-nums">
						({total.toLocaleString()})
					</span>
				</h2>
				{headerAction}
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
					dateFilter={dateFilter}
					onDateFilterChange={(next) => {
						setDateFilter(next);
						setPage(1);
					}}
					status={status}
				/>
			</CardContent>

			{/* Fixed-position, so where it sits in the tree doesn't matter; it lives
			    here so leaving the table unmounts it and stops playback. */}
			<RecordingPlayerBar />
		</Card>
	);
}
