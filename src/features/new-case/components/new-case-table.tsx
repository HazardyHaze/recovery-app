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
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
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
import { NewCaseRow } from "@/features/new-case/components/new-case-row";
import {
	DATE_RANGES,
	NEW_CASE_PAGE_SIZE,
	type DateRangeKey,
	type NewCase,
} from "@/features/new-case/data";
import { FILTERABLE_COLUMNS } from "@/features/new-case/filters";
import { activeFilterCount, type FilterState } from "@/hooks/use-data-filter";

/**
 * Column dividers, applied to the table rather than the shared primitive:
 * every other table in the app is borderless by row only, and this is the one
 * dense grid where vertical rules help scanning.
 */
const GRID =
	"[&_td]:border-r [&_th]:border-r [&_td:last-child]:border-r-0 [&_th:last-child]:border-r-0";

/**
 * Columns in render order, with their default widths.
 *
 * The order here is the order in the row component — the two must stay in step,
 * since `table-fixed` maps widths onto cells positionally.
 *
 * Every column `list-of-cases` actually returns, and no more. The endpoint
 * carries no phone arrays, employer block, job/grade or balance breakdown, so
 * the Assign Case columns reading those have nothing to show here.
 */
export const COLUMNS: ColumnDef[] = [
	// No `sortBy` on No. — it numbers the current order.
	{ key: "no", label: "No.", width: 60, align: "right" },
	{
		key: "accountNo",
		label: "Account No",
		width: 130,
		sortBy: (row: NewCase) => row.accountNo,
	},
	{
		key: "customer",
		label: "Customer",
		width: 220,
		sortBy: (row: NewCase) => row.name,
	},
	{ key: "ic", label: "IC", width: 140, sortBy: (row: NewCase) => row.nric },
	{
		key: "entity",
		label: "Entity",
		width: 90,
		sortBy: (row: NewCase) => row.entity,
	},
	{
		key: "aging",
		label: "Aging Since",
		width: 120,
		// "YYYY-MM" sorts correctly as a string.
		sortBy: (row: NewCase) => row.agingMonth,
	},
	{
		key: "recentOutcome",
		label: "Recent Outcome",
		width: 160,
		sortBy: (row: NewCase) =>
			row.recentCallOutcomeDesc ?? row.recentCallOutcome,
	},
	{
		key: "assignedTo",
		label: "Assigned To",
		width: 180,
		sortBy: (row: NewCase) => row.officerName,
	},
	{
		key: "assignedAt",
		label: "Assigned At",
		width: 160,
		// Sorted on the parsed number, not the string: the raw stamps are uniform
		// enough to sort lexically today, but a format change would reorder the
		// page silently.
		sortBy: (row: NewCase) => row.assignedAtMs,
	},
];

type NewCaseTableProps = {
	/** The current page's rows. */
	cases: NewCase[];
	/** Total across all pages, for the count and page math. */
	total: number;
	page: number;
	pageCount: number;
	onPageChange: (page: number) => void;
	search: string;
	onSearchChange: (search: string) => void;
	/** How far back the list reaches — sits beside the search box. */
	range: DateRangeKey;
	onRangeChange: (range: DateRangeKey) => void;
	/** True when the fetch failed — distinct from "no cases". */
	hasError?: boolean;
	/** Column filters — applied by the parent, which holds the unpaged rows. */
	filters: FilterState;
	onFiltersChange: (filters: FilterState) => void;
	/** Every row in range, so the filter panel can offer real values to pick from. */
	allRows: NewCase[];
	/** Column ordering — applied by the parent, which holds the unpaged rows. */
	sort: SortState;
	onSortChange: (key: string) => void;
	/** Clears the range back to its default alongside the filters. */
	onResetRange: () => void;
	/** True when the range — not a filter — is what emptied the table. */
	rangeIsNarrowing: boolean;
};

export function NewCaseTable({
	cases,
	total,
	page,
	pageCount,
	onPageChange,
	search,
	onSearchChange,
	range,
	onRangeChange,
	hasError,
	filters,
	onFiltersChange,
	allRows,
	sort,
	onSortChange,
	onResetRange,
	rangeIsNarrowing,
}: NewCaseTableProps) {
	// Its own storage key, so widening a column here does not resize Assign
	// Case's — the two tables share hooks but not layouts.
	const { widths, setWidth } = useColumnWidths(COLUMNS, "new-case");
	const { visibleColumns, hidden, setHidden, resetColumns } = useVisibleColumns(
		COLUMNS,
		"new-case",
	);

	// Passed to every row so the cells line up with the header after a hide.
	const columnKeys = visibleColumns.map((column) => column.key);

	const filterCount = activeFilterCount(filters, FILTERABLE_COLUMNS);

	// Read by both the select trigger and the empty state, so the period named in
	// the message is always the one the control is showing.
	const rangeLabel =
		DATE_RANGES.find((option) => option.key === range)?.label ?? range;

	return (
		<div className="flex min-h-0 flex-1 flex-col gap-3">
			<div className="flex flex-wrap items-center gap-2">
				<div className="relative w-full sm:max-w-xs">
					<Search className="absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
					<Input
						className="pl-8"
						placeholder="Search name, account no or IC"
						value={search}
						onChange={(event) => onSearchChange(event.target.value)}
					/>
				</div>

				{/* The window the page is about — kept beside the search box rather
				    than inside the filter panel, since it is on by default and a
				    default-on filter hidden behind a popover reads as missing data. */}
				<Select
					value={range}
					onValueChange={(value) =>
						onRangeChange((value as DateRangeKey) ?? range)
					}
				>
					<SelectTrigger className="w-36">
						<SelectValue>{() => rangeLabel}</SelectValue>
					</SelectTrigger>
					<SelectContent>
						{DATE_RANGES.map((option) => (
							<SelectItem key={option.key} value={option.key}>
								{option.label}
							</SelectItem>
						))}
					</SelectContent>
				</Select>

				<DataFilter
					columns={FILTERABLE_COLUMNS}
					filters={filters}
					onChange={onFiltersChange}
					rows={allRows}
				/>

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
					message="Could not load cases. Check your connection and refresh to try again."
				/>
			) : total === 0 ? (
				// Distinct messages: an over-narrow window is a dead end unless the
				// user is told the range or filter — not the data — is what emptied
				// the table. The range is checked first because it is on by default,
				// so it is the likelier culprit.
				rangeIsNarrowing ? (
					<EmptyState
						variant="boxed"
						// Names the active period rather than saying "this period": on the
						// default range the answer is usually "nothing was assigned today",
						// which reads as a fact about the queue rather than a dead end.
						message={`No cases assigned ${rangeLabel.toLowerCase()}.`}
						action={
							<Button size="sm" variant="outline" onClick={onResetRange}>
								Show all time
							</Button>
						}
					/>
				) : filterCount > 0 ? (
					<EmptyState
						variant="boxed"
						message="No cases match the current filters."
						action={
							<Button
								size="sm"
								variant="outline"
								onClick={() => onFiltersChange({})}
							>
								Clear filters
							</Button>
						}
					/>
				) : (
					<EmptyState variant="boxed" message="No cases found." />
				)
			) : (
				<>
					{/* One scroll container, not two: the Table primitive brings its own
					    overflow-x-auto, so wrapping it in another scroller left the
					    horizontal bar stranded on an inner element. Scrolling both axes
					    here also keeps the sticky header resolving against it. */}
					<div className="flex min-h-0 flex-1 flex-col rounded-lg border">
						{/* table-fixed makes the colgroup widths authoritative; without it
						    the browser re-fits columns to their content and a drag has no
						    lasting effect. */}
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
							{/* Grey in light mode only: bg-background left the header
							    indistinguishable from the rows there, while dark mode already
							    reads well. Opaque either way, for the sticky scroll. */}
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
								{cases.map((row, index) => (
									<NewCaseRow
										key={row.id}
										row={row}
										// Continues across pages rather than restarting at 1.
										index={(page - 1) * NEW_CASE_PAGE_SIZE + index + 1}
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
								{total.toLocaleString()} cases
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
