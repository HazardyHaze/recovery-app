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
import { cn } from "@/lib/utils";
import { AssignCaseRow } from "@/features/assign-case/components/assign-case-row";
import { DataFilter } from "@/components/ui/data-filter";
import { ManageFields } from "@/components/ui/manage-fields";
import {
	ResizableHead,
	useColumnWidths,
	useVisibleColumns,
	type ColumnDef,
	type SortState,
} from "@/components/ui/resizable-header";
import {
	ASSIGN_CASE_PAGE_SIZE,
	ENTITIES,
	type AssignCase,
	type AssignCaseOptions,
	type Entity,
} from "@/features/assign-case/data";
import { FILTERABLE_COLUMNS } from "@/features/assign-case/filters";
import {
	activeFilterCount,
	type FilterState,
} from "@/hooks/use-data-filter";

/**
 * Column dividers, applied to the table rather than the shared primitive:
 * every other table in the app is borderless by row only, and this is the one
 * dense grid where vertical rules help scanning.
 */
const GRID = "[&_td]:border-r [&_th]:border-r [&_td:last-child]:border-r-0 [&_th:last-child]:border-r-0";

/**
 * Columns in render order, with their default widths.
 *
 * The order here is the order in the row component — the two must stay in step,
 * since `table-fixed` maps widths onto cells positionally.
 */
export const COLUMNS: ColumnDef[] = [
	// No `sortBy` on No. (it numbers the current order), Action (a button), or
	// the five editable fields — reordering a row while it is being edited would
	// move it out from under the officer.
	{ key: "no", label: "No.", width: 60, align: "right" },
	{
		key: "accountNo",
		label: "Account No",
		width: 120,
		sortBy: (row: AssignCase) => row.accountNo,
	},
	{
		key: "customer",
		label: "Customer",
		width: 200,
		sortBy: (row: AssignCase) => row.name,
	},
	{ key: "ic", label: "IC", width: 130, sortBy: (row: AssignCase) => row.nric },
	{
		key: "entity",
		label: "Entity",
		width: 80,
		sortBy: (row: AssignCase) => row.entity,
	},
	{
		key: "aging",
		label: "Aging Since",
		width: 110,
		// "YYYY-MM" sorts correctly as a string.
		sortBy: (row: AssignCase) => row.agingMonth,
	},
	{
		key: "outstanding",
		label: "Outstanding",
		width: 120,
		align: "right",
		sortBy: (row: AssignCase) => row.outstanding,
	},
	{
		key: "manualPaid",
		label: "Manual Paid",
		width: 120,
		align: "right",
		sortBy: (row: AssignCase) => row.manualPaidConfirm,
	},
	{
		key: "totalOutstanding",
		label: "Total Outstanding",
		width: 140,
		align: "right",
		sortBy: (row: AssignCase) => row.totalOutstanding,
	},
	{ key: "mobile", label: "Mobile Number", width: 150 },
	{ key: "office", label: "Office Number", width: 150 },
	{ key: "reason", label: "Reason", width: 170 },
	{ key: "acctType", label: "Acct Type", width: 170 },
	{ key: "assignedTo", label: "Assigned To", width: 190 },
	{
		key: "recentOutcome",
		label: "Recent Outcome",
		width: 130,
		sortBy: (row: AssignCase) => row.recentCallOutcome,
	},
	{ key: "job", label: "Job", width: 150, sortBy: (row: AssignCase) => row.job },
	{
		key: "grade",
		label: "Grade",
		width: 80,
		sortBy: (row: AssignCase) => row.grade,
	},
	{
		key: "employer",
		label: "Employer",
		width: 200,
		sortBy: (row: AssignCase) => row.employerName,
	},
	{
		key: "employerAddress",
		label: "Employer Address",
		width: 220,
		sortBy: (row: AssignCase) => row.employerAddress,
	},
	{
		key: "city",
		label: "City",
		width: 120,
		sortBy: (row: AssignCase) => row.employerCity,
	},
	{
		key: "poscode",
		label: "Poscode",
		width: 90,
		sortBy: (row: AssignCase) => row.employerPoscode,
	},
	{
		key: "state",
		label: "State",
		width: 130,
		sortBy: (row: AssignCase) => row.employerState,
	},
	{ key: "action", label: "Action", width: 100 },
];

type AssignCaseTableProps = {
	/** The current page's rows. */
	cases: AssignCase[];
	/** Total across all pages, for the count and page math. */
	total: number;
	page: number;
	pageCount: number;
	onPageChange: (page: number) => void;
	search: string;
	onSearchChange: (search: string) => void;
	/** Lending entity filter — sits beside the search box. */
	entity: Entity;
	onEntityChange: (entity: Entity) => void;
	/** Dropdown options for the editable cells. */
	options: AssignCaseOptions;
	/** Receives a saved case so the parent can patch its row in place. */
	onSaved: (updated: AssignCase) => void;
	/** True when the fetch failed — distinct from "no cases". */
	hasError?: boolean;
	/** Column filters — applied by the parent, which holds the unpaged rows. */
	filters: FilterState;
	onFiltersChange: (filters: FilterState) => void;
	/** Every loaded row, so the filter panel can offer real values to pick from. */
	allRows: AssignCase[];
	/** Column ordering — applied by the parent, which holds the unpaged rows. */
	sort: SortState;
	onSortChange: (key: string) => void;
};

export function AssignCaseTable({
	cases,
	total,
	page,
	pageCount,
	onPageChange,
	search,
	onSearchChange,
	entity,
	onEntityChange,
	options,
	onSaved,
	hasError,
	filters,
	onFiltersChange,
	allRows,
	sort,
	onSortChange,
}: AssignCaseTableProps) {
	// No bulk width reset in the toolbar — double-clicking a resize handle still
	// restores one column's default, which is the finer-grained way back.
	// Storage key unchanged from before the hooks moved to components/ui, so
	// layouts officers have already saved keep applying.
	const { widths, setWidth } = useColumnWidths(COLUMNS, "assign-case");
	const { visibleColumns, hidden, setHidden, resetColumns } =
		useVisibleColumns(COLUMNS, "assign-case");

	// Passed to every row so the cells line up with the header after a hide.
	const columnKeys = visibleColumns.map((column) => column.key);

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
				<Select
					value={entity}
					onValueChange={(value) => onEntityChange((value as Entity) ?? entity)}
				>
					<SelectTrigger className="w-28">
						<SelectValue>{(value: string) => value}</SelectValue>
					</SelectTrigger>
					<SelectContent>
						{ENTITIES.map((option) => (
							<SelectItem key={option} value={option}>
								{option}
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

				{/* Action is left out: hiding it would strand a row's unsaved edits
				    with no way to commit them. */}
				<ManageFields
					className="ml-auto"
					columns={COLUMNS.filter((column) => column.key !== "action")}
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
				// Distinct messages: an over-narrow filter is a dead end unless the
				// user is told the filter — not the data — is what emptied the table.
				activeFilterCount(filters, FILTERABLE_COLUMNS) > 0 ? (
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
								{/* Editable columns sit together after the identity block, so a
								    user scrolls once to reach everything they can change. */}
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
									// Paired with D_NO so rows still key uniquely when ROW_ID is
									// absent, which would otherwise collide on NaN.
									<AssignCaseRow
										key={`${row.rowId}#${row.accountNo}`}
										row={row}
										// Continues across pages rather than restarting at 1.
										index={(page - 1) * ASSIGN_CASE_PAGE_SIZE + index + 1}
										options={options}
										onSaved={onSaved}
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
