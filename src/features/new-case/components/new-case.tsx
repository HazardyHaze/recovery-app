"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
	NewCaseTable,
	COLUMNS,
} from "@/features/new-case/components/new-case-table";
import {
	nextSort,
	sortRows,
	type SortState,
} from "@/components/ui/resizable-header";
import {
	DATE_RANGES,
	DEFAULT_RANGE,
	NEW_CASE_PAGE_SIZE,
	withinRange,
	type DateRangeKey,
	type NewCase as NewCaseRowData,
} from "@/features/new-case/data";
import { FILTERABLE_COLUMNS } from "@/features/new-case/filters";
import {
	applyFilters,
	EMPTY_FILTERS,
	type FilterState,
} from "@/hooks/use-data-filter";

/** Newest assigned first — the order the page exists to show. */
const NEWEST_FIRST: SortState = { key: "assignedAt", direction: "desc" };

/**
 * Whether we are past the first client render.
 *
 * The date window is measured against the viewer's clock, which the server does
 * not share, so windowing during SSR would render one set of rows on the server
 * and another on hydration. Read through `useSyncExternalStore` — the same
 * idiom the column-layout hooks use — rather than a mount effect, which sets
 * state during render and cascades.
 */
const NEVER_CHANGES = () => () => {};
const onClient = () => true;
const onServer = () => false;

type NewCaseProps = {
	/** Every case, fetched by the page; null when the call failed. */
	cases: NewCaseRowData[] | null;
	/** Why the server-side fetch failed, shown inline rather than only logged. */
	loadError?: string | null;
};

export function NewCase({ cases, loadError }: NewCaseProps) {
	const [page, setPage] = useState(1);
	const [search, setSearch] = useState("");
	const [range, setRange] = useState<DateRangeKey>(DEFAULT_RANGE);
	const [filters, setFilters] = useState<FilterState>(EMPTY_FILTERS);
	// Defaults to newest first rather than the order the backend sent: "latest
	// cases" is the point of the page. A header click still re-sorts from here.
	const [sort, setSort] = useState<SortState>(NEWEST_FIRST);

	// Unbounded until hydrated, then the real window applies.
	const mounted = useSyncExternalStore(NEVER_CHANGES, onClient, onServer);

	const all = useMemo(() => cases ?? [], [cases]);

	const days = DATE_RANGES.find((option) => option.key === range)?.days ?? null;

	// Windowed first: the filter panel's options should describe the period on
	// screen, so widening the range is what reveals more values to filter by.
	const inRange = useMemo(
		() => (mounted ? withinRange(all, days) : all),
		[all, days, mounted],
	);

	// Filtered client-side: the endpoint takes no parameters at all, so every
	// narrowing happens in memory over the one response.
	const term = search.trim().toLowerCase();
	const searched = useMemo(
		() =>
			term
				? inRange.filter(
						(row) =>
							row.name.toLowerCase().includes(term) ||
							row.accountNo.toLowerCase().includes(term) ||
							row.nric.toLowerCase().includes(term),
					)
				: inRange,
		[inRange, term],
	);

	// Column filters narrow further — search and filters compose rather than
	// override, so a term inside a filtered set behaves as expected.
	const filtered = useMemo(
		() => applyFilters(searched, filters, FILTERABLE_COLUMNS),
		[searched, filters],
	);

	// Ordered before paging, so a sort spans the whole filtered set rather than
	// rearranging the 25 rows in view.
	const ordered = useMemo(
		() => sortRows(filtered, COLUMNS, sort),
		[filtered, sort],
	);

	const total = ordered.length;
	const pageCount = Math.max(1, Math.ceil(total / NEW_CASE_PAGE_SIZE));
	// Clamped: deleting the search term can leave `page` past the last page.
	const safePage = Math.min(page, pageCount);
	const pageCases = ordered.slice(
		(safePage - 1) * NEW_CASE_PAGE_SIZE,
		safePage * NEW_CASE_PAGE_SIZE,
	);

	// Tells the empty state which control emptied the table: the range is on by
	// default, so "no cases in this period" is the likelier explanation than a
	// filter the officer set themselves.
	const rangeIsNarrowing = days !== null && inRange.length === 0 && all.length > 0;

	return (
		<div className="flex min-h-0 flex-1 flex-col gap-4">
			<Card className="flex min-h-0 flex-1 flex-col gap-0 py-0">
				<CardHeader className="flex flex-row items-center justify-between gap-2 border-b py-3">
					<h2 className="text-sm font-semibold">
						New Case{" "}
						<span className="text-muted-foreground tabular-nums">
							({total.toLocaleString()})
						</span>
					</h2>
				</CardHeader>

				<CardContent className="flex min-h-0 flex-1 flex-col gap-3 p-4">
					{loadError ? (
						<p className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
							{loadError}
						</p>
					) : null}

					<NewCaseTable
						cases={pageCases}
						total={total}
						page={safePage}
						pageCount={pageCount}
						onPageChange={setPage}
						search={search}
						onSearchChange={(next) => {
							setSearch(next);
							setPage(1);
						}}
						range={range}
						onRangeChange={(next) => {
							setRange(next);
							setPage(1);
						}}
						hasError={cases === null}
						filters={filters}
						onFiltersChange={(next) => {
							setFilters(next);
							setPage(1);
						}}
						// Windowed but unfiltered, so the panel's dropdowns keep offering
						// every value in the period rather than narrowing as rules are added.
						allRows={inRange}
						sort={sort}
						onSortChange={(key) => {
							setSort((current) => nextSort(current, key));
							// The row that was on this page is somewhere else under a
							// different order.
							setPage(1);
						}}
						onResetRange={() => {
							setRange("all");
							setPage(1);
						}}
						rangeIsNarrowing={rangeIsNarrowing}
					/>
				</CardContent>
			</Card>
		</div>
	);
}
