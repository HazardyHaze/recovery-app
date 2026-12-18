"use client";

import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
	Table,
	TableBody,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import { EmptyState } from "@/components/ui/empty-state";
import { DataFilter } from "@/components/ui/data-filter";
import { ManageFields } from "@/components/ui/manage-fields";
import {
	ResizableHead,
	useColumnWidths,
	useVisibleColumns,
	type ColumnDef,
	type SortState,
} from "@/components/ui/resizable-header";
import { cn } from "@/lib/utils";
import { CallLogRow } from "@/features/analytics/components/call-log-row";
import {
	ALL_DATES,
	CALL_LOG_PAGE_SIZE,
	dateFilterBounds,
	type CallDateFilter,
	type CallLog,
} from "@/features/analytics/data";
import { CallDateFilterButton } from "@/features/analytics/components/call-date-filter";
import { FILTERABLE_COLUMNS } from "@/features/analytics/filters";
import { activeFilterCount, type FilterState } from "@/hooks/use-data-filter";

/**
 * Column dividers, matching the New Case grid — this is the app's other dense
 * table, where vertical rules help scan across a wide row.
 */
const GRID =
	"[&_td]:border-r [&_th]:border-r [&_td:last-child]:border-r-0 [&_th:last-child]:border-r-0";

/**
 * Columns in render order, with their default widths.
 *
 * The order here is the order in the row component — the two must stay in step,
 * since `table-fixed` maps widths onto cells positionally.
 *
 * Mirrors the columns the legacy jpweb table showed, which is every field
 * `calls/list` returns apart from CALL_ID and CUSTOMER_ID (internal ids) and
 * STARTED_AT, which duplicates CREATED_AT on every row seen so far.
 */
export const COLUMNS: ColumnDef[] = [
	// No `sortBy` on No. — it numbers the current order.
	{ key: "no", label: "No.", width: 60, align: "right" },
	{
		key: "createdAt",
		label: "Date/Time",
		width: 150,
		// Sorted on the parsed number, not the formatted label, which drops the
		// year and would order "1 Oct" before "24 Sep".
		sortBy: (row: CallLog) => row.createdAtMs,
	},
	{
		key: "officer",
		label: "Officer",
		width: 140,
		sortBy: (row: CallLog) => row.officer,
	},
	{
		key: "phoneNumber",
		label: "Phone Number",
		width: 140,
		sortBy: (row: CallLog) => row.phoneNumber,
	},
	{
		key: "customerName",
		label: "Customer Name",
		width: 200,
		sortBy: (row: CallLog) => row.customerName,
	},
	{
		key: "status",
		label: "Status",
		width: 120,
		sortBy: (row: CallLog) => row.status,
	},
	// Beside Status, so the play button sits next to whether the call
	// connected, within reach without scrolling across.
	// No `sortBy`: ordering by a URL is meaningless. Filter by "Recording"
	// instead, which buckets to Available / None.
	{ key: "recording", label: "Recording", width: 100 },
	{
		key: "duration",
		label: "Duration",
		width: 100,
		align: "right",
		// The raw seconds, so 9:30 sorts above 10:00 — the m:ss label would not.
		sortBy: (row: CallLog) => row.durationSec,
	},
	{
		key: "answeredAt",
		label: "Answered At",
		width: 150,
		sortBy: (row: CallLog) => row.answeredAt,
	},
	{
		key: "endedAt",
		label: "Ended At",
		width: 150,
		sortBy: (row: CallLog) => row.endedAt,
	},
	{
		key: "hangupCause",
		label: "Hangup Cause",
		width: 150,
		sortBy: (row: CallLog) => row.hangupCause,
	},
];

type CallLogTableProps = {
	/** The current page's rows. */
	logs: CallLog[];
	/** Total across all pages, for the count and page math. */
	total: number;
	page: number;
	pageCount: number;
	onPageChange: (page: number) => void;
	search: string;
	onSearchChange: (search: string) => void;
	/** True when the fetch failed — distinct from "no calls". */
	hasError?: boolean;
	/** Column filters — applied by the parent, which holds the unpaged rows. */
	filters: FilterState;
	onFiltersChange: (filters: FilterState) => void;
	/** Every row, so the filter panel can offer real values to pick from. */
	allRows: CallLog[];
	/** Column ordering — applied by the parent, which holds the unpaged rows. */
	sort: SortState;
	onSortChange: (key: string) => void;
	/** Day / range / month — applied by the parent, like the column filters. */
	dateFilter: CallDateFilter;
	onDateFilterChange: (filter: CallDateFilter) => void;
	/** A line beside the filters, e.g. that older calls are still loading. */
	status?: React.ReactNode;
};

export function CallLogTable({
	logs,
	total,
	page,
	pageCount,
	onPageChange,
	search,
	onSearchChange,
	hasError,
	filters,
	onFiltersChange,
	allRows,
	sort,
	onSortChange,
	dateFilter,
	onDateFilterChange,
	status,
}: CallLogTableProps) {
	// Its own storage key, so widening a column here does not resize New Case's —
	// the tables share hooks but not layouts.
	const { widths, setWidth } = useColumnWidths(COLUMNS, "call-logs");
	const { visibleColumns, hidden, setHidden, resetColumns } = useVisibleColumns(
		COLUMNS,
		"call-logs",
	);

	// Passed to every row so the cells line up with the header after a hide.
	const columnKeys = visibleColumns.map((column) => column.key);

	const filterCount =
		activeFilterCount(filters, FILTERABLE_COLUMNS) + (dateFilterBounds(dateFilter) ? 1 : 0);

	return (
		<div className="flex min-h-0 flex-1 flex-col gap-3">
			<div className="flex flex-wrap items-center gap-2">
				<div className="relative w-full sm:max-w-xs">
					<Search className="absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
					<Input
						className="pl-8"
						placeholder="Search officer, phone or customer"
						value={search}
						onChange={(event) => onSearchChange(event.target.value)}
					/>
				</div>

				<DataFilter
					columns={FILTERABLE_COLUMNS}
					filters={filters}
					onChange={onFiltersChange}
					rows={allRows}
				/>

				<CallDateFilterButton value={dateFilter} onChange={onDateFilterChange} />

				{status ? <span className="text-xs text-muted-foreground">{status}</span> : null}

				<ManageFields
					className="ml-auto"
					columns={COLUMNS}
					hidden={hidden}
					onChange={setHidden}
					onReset={resetColumns}
				/>
			</div>

			{hasError ? (
				<EmptyState
					variant="boxed"
					message="Could not load call logs. Check your connection and refresh to try again."
				/>
			) : total === 0 ? (
				// Distinct messages: a filtered-empty table is a dead end unless the
				// user is told a filter, not the data, is what emptied it.
				filterCount > 0 || search.trim() ? (
					<EmptyState
						variant="boxed"
						message="No calls match the current filters."
						action={
							<Button
								size="sm"
								variant="outline"
								onClick={() => {
									onFiltersChange({});
									onSearchChange("");
									onDateFilterChange(ALL_DATES);
								}}
							>
								Clear filters
							</Button>
						}
					/>
				) : (
					<EmptyState variant="boxed" message="No calls logged yet." />
				)
			) : (
				<>
					{/* One scroll container, not two: the Table primitive brings its own
					    overflow-x-auto, so wrapping it in another scroller strands the
					    horizontal bar on an inner element. */}
					<div className="flex min-h-0 flex-1 flex-col rounded-lg border">
						{/* table-fixed makes the colgroup widths authoritative; without it
						    the browser re-fits columns to content and a drag has no effect. */}
						<Table
							containerClassName="scrollbar-thin min-h-0 flex-1 overflow-auto"
							className={cn(GRID, "table-fixed")}
						>
							<colgroup>
								{visibleColumns.map((column) => (
									<col
										key={column.key}
										style={{ width: `${widths[column.key] ?? column.width}px` }}
									/>
								))}
							</colgroup>
							{/* Grey in light mode only, and opaque either way so rows don't
							    show through the sticky header as they scroll under it. */}
							<TableHeader className="sticky top-0 z-10 bg-muted dark:bg-background">
								<TableRow className="[&>th]:whitespace-nowrap">
									{visibleColumns.map((column) => (
										<ResizableHead
											key={column.key}
											column={column}
											width={widths[column.key] ?? column.width}
											onResize={setWidth}
											sort={sort}
											onSort={onSortChange}
										/>
									))}
								</TableRow>
							</TableHeader>
							<TableBody>
								{logs.map((row, index) => (
									<CallLogRow
										key={row.id}
										row={row}
										// Continues across pages rather than restarting at 1.
										index={(page - 1) * CALL_LOG_PAGE_SIZE + index + 1}
										columnKeys={columnKeys}
									/>
								))}
							</TableBody>
						</Table>
					</div>

					{/* Hidden on a single page, so a short list carries no dead controls. */}
					{pageCount > 1 ? (
						<div className="flex items-center justify-between gap-2">
							<span className="text-xs text-muted-foreground tabular-nums">
								Page {page.toLocaleString()} of {pageCount.toLocaleString()} ·{" "}
								{total.toLocaleString()} calls
							</span>
							<div className="flex items-center gap-1">
								<Button
									size="xs"
									variant="outline"
									disabled={page <= 1}
									onClick={() => onPageChange(page - 1)}
									aria-label="Previous page"
								>
									<ChevronLeft />
								</Button>
								<Button
									size="xs"
									variant="outline"
									disabled={page >= pageCount}
									onClick={() => onPageChange(page + 1)}
									aria-label="Next page"
								>
									<ChevronRight />
								</Button>
							</div>
						</div>
					) : null}
				</>
			)}
		</div>
	);
}
