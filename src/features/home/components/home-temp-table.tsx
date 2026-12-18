"use client";

import { Fragment } from "react";
import { ChevronLeft, ChevronRight, ChevronRightIcon } from "lucide-react";
import { CollectorAvatar } from "@/components/ui/collector-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import {
	ResizableHead,
	useColumnWidths,
	type ColumnDef,
	type SortState,
} from "@/components/ui/resizable-header";
import { cn } from "@/lib/utils";
import {
	CASES_PAGE_SIZE,
	formatRM,
	formatUpdatedAt,
	remarkLabel,
	type AssignedCase,
} from "@/features/home/data";

/**
 * Columns in render order. The order must match the row's cells below, since
 * `table-fixed` maps widths onto cells positionally.
 *
 * Home's list as a wide table: everything the Home cards showed stacked, now
 * one column each and on a single line, so more cases fit and every figure
 * can be sorted.
 */
export const HOME_TEMP_COLUMNS: ColumnDef[] = [
	{ key: "no", label: "#", width: 56, align: "right" },
	{
		key: "customer",
		label: "Customer",
		width: 240,
		sortBy: (row: AssignedCase) => row.name,
	},
	{ key: "ic", label: "IC", width: 140, sortBy: (row: AssignedCase) => row.nric },
	{
		key: "accountNo",
		label: "Account No",
		width: 130,
		sortBy: (row: AssignedCase) => row.accountNo,
	},
	{
		key: "entity",
		label: "Entity",
		width: 80,
		sortBy: (row: AssignedCase) => row.entity,
	},
	{
		key: "blCode",
		label: "BL Code",
		width: 90,
		sortBy: (row: AssignedCase) => row.blCode,
	},
	{
		key: "aging",
		label: "Aging Since",
		width: 110,
		// The raw "YYYY-MM", not the "Dec 2021" label, so it sorts by date.
		sortBy: (row: AssignedCase) => row.agingStart,
	},
	{
		key: "disbursedDate",
		label: "Disbursement Date",
		width: 140,
		// "YYYY-MM-DD" sorts as a date.
		sortBy: (row: AssignedCase) => row.disbursedDate,
	},
	{
		key: "remark",
		label: "Remark",
		width: 130,
		sortBy: (row: AssignedCase) => row.remark,
	},
	{
		key: "callOutcome",
		label: "Call Outcome",
		width: 170,
		sortBy: (row: AssignedCase) => row.callOutcome,
	},
	{
		key: "reason",
		label: "Reason",
		width: 150,
		// OCCPN_GROUP — why the account fell into collections, e.g. RESIGNED.
		sortBy: (row: AssignedCase) => row.reason,
	},
	{
		key: "outstanding",
		label: "Outstanding",
		width: 130,
		align: "right",
		sortBy: (row: AssignedCase) => row.outstanding,
	},
	{
		key: "loanAmount",
		label: "Loan Amount",
		width: 140,
		align: "right",
		sortBy: (row: AssignedCase) => row.loanAmount,
	},
	{
		key: "settlement",
		label: "Settlement Amount",
		width: 150,
		align: "right",
		sortBy: (row: AssignedCase) => row.settlement,
	},
	{
		key: "address",
		label: "Customer Full Address",
		width: 280,
		sortBy: (row: AssignedCase) => row.fullAddress,
	},
	{
		key: "officer",
		label: "Officer",
		width: 160,
		sortBy: (row: AssignedCase) => row.officerName,
	},
	// No header text: a narrow affordance column marking rows as openable.
	{ key: "open", label: "", width: 40 },
];

/** New Case: the same columns, with when each case was assigned after Officer. */
export const NEW_CASE_COLUMNS: ColumnDef[] = HOME_TEMP_COLUMNS.flatMap((column) =>
	column.key === "officer"
		? [
				column,
				{
					key: "assignedAt",
					label: "Assigned At",
					width: 170,
					// "YYYY-MM-DD HH:mm:ss" sorts as a time.
					sortBy: (row: AssignedCase) => row.assignedAt,
				},
			]
		: [column],
);

/** "2022-01-15" → "15 Jan 2022"; anything unparseable is shown as it came. */
function formatDisbursedDate(value: string | null): string | null {
	if (!value) return null;
	const [year, month, day] = value.split("-").map(Number);
	if (!year || !month || !day) return value;
	return new Date(year, month - 1, day).toLocaleDateString("en-GB", {
		day: "numeric",
		month: "short",
		year: "numeric",
	});
}

/** A muted dash wherever the payload carries nothing. */
function orDash(value: string | null | undefined) {
	return value ? value : <span className="text-muted-foreground">—</span>;
}

/** "Ageing since Dec 2021" → "Dec 2021": the column header says the rest. */
function agingShort(label: string): string {
	return label.replace(/^\s*age?ing since\s*/i, "");
}

type HomeTempTableProps = {
	/** The current page's rows. */
	cases: AssignedCase[];
	/** Total across all pages, for the footer and page math. */
	total: number;
	page: number;
	pageCount: number;
	onPageChange: (page: number) => void;
	sort: SortState;
	onSortChange: (key: string) => void;
	visibleColumns: ColumnDef[];
	/** Every column this list offers — HOME_TEMP_COLUMNS or NEW_CASE_COLUMNS. */
	columns: ColumnDef[];
	/** Where its column widths are remembered, one per list. */
	storageKey: string;
	/** The case whose detail panel is open, highlighted while it is. */
	selectedId: string | null;
	onSelect: (row: AssignedCase) => void;
	/** What to show when there are no rows; differs by why there are none. */
	empty: React.ReactNode;
};

export function HomeTempTable({
	cases,
	total,
	page,
	pageCount,
	onPageChange,
	sort,
	onSortChange,
	visibleColumns,
	columns,
	storageKey,
	selectedId,
	onSelect,
	empty,
}: HomeTempTableProps) {
	const { widths, setWidth } = useColumnWidths(columns, storageKey);

	if (total === 0) return <>{empty}</>;

	const columnKeys = visibleColumns.map((column) => column.key);

	// Totals of the money columns over the rows on screen — this page, as
	// searched, filtered and sorted. A case with no figure adds nothing.
	const pageTotals: Partial<Record<string, number>> = {
		outstanding: cases.reduce((sum, row) => sum + (row.outstanding ?? 0), 0),
		loanAmount: cases.reduce((sum, row) => sum + (row.loanAmount ?? 0), 0),
		settlement: cases.reduce((sum, row) => sum + (row.settlement ?? 0), 0),
	};

	return (
		<>
			<div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border bg-card">
				<Table
					containerClassName="scrollbar-thin min-h-0 flex-1 overflow-auto"
					className="table-fixed"
				>
					<colgroup>
						{visibleColumns.map((column) => (
							<col
								key={column.key}
								style={{ width: `${widths[column.key] ?? column.width}px` }}
							/>
						))}
					</colgroup>
					<TableHeader className="sticky top-0 z-10 bg-card">
						{/* Page totals, above the column names: only the money columns
						    carry one, and it covers the rows currently shown. */}
						<TableRow className="border-b-0 hover:bg-transparent">
							{visibleColumns.map((column, index) => {
								const sum = pageTotals[column.key];
								return (
									<TableHead
										key={column.key}
										className={cn(
											"h-8 text-xs font-semibold whitespace-nowrap tabular-nums",
											column.key === "outstanding"
												? "text-right text-destructive"
												: "text-right text-foreground",
										)}
									>
										{sum !== undefined ? (
											<span title={`Total of the ${cases.length} cases on this page`}>
												{formatRM(sum)}
											</span>
										) : index === 0 ? (
											<span className="text-[0.6875rem] font-medium tracking-wider text-muted-foreground uppercase">
												Σ
											</span>
										) : null}
									</TableHead>
								);
							})}
						</TableRow>
						<TableRow className="[&>th]:text-[0.6875rem] [&>th]:font-semibold [&>th]:tracking-wider [&>th]:whitespace-nowrap [&>th]:text-muted-foreground [&>th]:uppercase">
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
							<HomeTempRow
								key={row.id}
								row={row}
								// Continues across pages rather than restarting at 1.
								index={(page - 1) * CASES_PAGE_SIZE + index + 1}
								columnKeys={columnKeys}
								selected={row.id === selectedId}
								onSelect={onSelect}
							/>
						))}
					</TableBody>
				</Table>
			</div>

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
	);
}

function HomeTempRow({
	row,
	index,
	columnKeys,
	selected,
	onSelect,
}: {
	row: AssignedCase;
	index: number;
	columnKeys: string[];
	selected: boolean;
	onSelect: (row: AssignedCase) => void;
}) {
	const cells: Record<string, React.ReactNode> = {
		no: (
			<TableCell className="pl-4 text-right text-xs text-muted-foreground tabular-nums">
				{index}
			</TableCell>
		),
		customer: (
			<TableCell>
				{/* The collector's badge, not the customer's initials: an admin
				    scanning the list sees whose case each row is. */}
				<div className="flex min-w-0 items-center gap-2.5">
					<CollectorAvatar id={row.officerId} name={row.officerName} />
					<p className="truncate font-medium" title={row.name}>
						{row.name || "—"}
					</p>
				</div>
			</TableCell>
		),
		ic: <TableCell className="truncate tabular-nums">{orDash(row.nric)}</TableCell>,
		accountNo: (
			<TableCell className="truncate tabular-nums">{orDash(row.accountNo)}</TableCell>
		),
		entity: (
			<TableCell>
				{row.entity ? (
					<span className="rounded-md border px-1.5 py-0.5 text-xs font-medium">
						{row.entity}
					</span>
				) : (
					orDash(null)
				)}
			</TableCell>
		),
		blCode: <TableCell className="truncate">{orDash(row.blCode)}</TableCell>,
		aging: (
			<TableCell className="truncate tabular-nums">
				{orDash(agingShort(row.agingMonth))}
			</TableCell>
		),
		disbursedDate: (
			<TableCell className="truncate tabular-nums">
				{orDash(formatDisbursedDate(row.disbursedDate))}
			</TableCell>
		),
		remark: (
			<TableCell>
				{/* Same chip as Home's list: amber once worked, muted while
				    untouched — the state an officer is scanning for. */}
				<Badge
					variant="secondary"
					className={cn(
						"max-w-full truncate",
						row.remark
							? "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400"
							: "border-border bg-muted text-muted-foreground",
					)}
				>
					{row.remark ? remarkLabel(row.remark) : "Not touch yet"}
				</Badge>
			</TableCell>
		),
		callOutcome: (
			<TableCell className="truncate" title={row.callOutcome ?? undefined}>
				{orDash(row.callOutcome)}
			</TableCell>
		),
		reason: (
			<TableCell className="truncate" title={row.reason ?? undefined}>
				{orDash(row.reason)}
			</TableCell>
		),
		outstanding: (
			// Destructive, as on Home: the balance is what the officer is chasing.
			<TableCell className="text-right font-semibold text-destructive tabular-nums">
				{row.outstanding === null ? orDash(null) : formatRM(row.outstanding)}
			</TableCell>
		),
		loanAmount: (
			<TableCell className="text-right tabular-nums">
				{row.loanAmount === null ? orDash(null) : formatRM(row.loanAmount)}
			</TableCell>
		),
		settlement: (
			<TableCell className="text-right tabular-nums">
				{row.settlement === null ? orDash(null) : formatRM(row.settlement)}
			</TableCell>
		),
		address: (
			// Truncated to one line like every cell; the whole address on hover.
			<TableCell className="truncate" title={row.fullAddress ?? undefined}>
				{orDash(row.fullAddress)}
			</TableCell>
		),
		assignedAt: (
			// Relative to the viewer's today ("Today 10:08 AM"), so the server's
			// render can differ by a day boundary; the raw stamp is on hover.
			<TableCell
				className="whitespace-nowrap text-muted-foreground tabular-nums"
				title={row.assignedAt || undefined}
			>
				<span suppressHydrationWarning>{orDash(formatUpdatedAt(row.assignedAt))}</span>
			</TableCell>
		),
		officer: (
			<TableCell className="truncate" title={row.officerId || undefined}>
				{row.officerName || (
					<span className="text-muted-foreground">Unassigned</span>
				)}
			</TableCell>
		),
		open: (
			<TableCell className="pr-3">
				<ChevronRightIcon
					aria-hidden
					className="size-4 text-muted-foreground transition-transform group-hover/row:translate-x-0.5 group-hover/row:text-foreground"
				/>
			</TableCell>
		),
	};

	return (
		// The whole row opens the case, so it is focusable and answers Enter and
		// Space like the button it behaves as.
		<TableRow
			tabIndex={0}
			aria-label={`Open ${row.name || row.accountNo}`}
			aria-selected={selected}
			onClick={() => onSelect(row)}
			onKeyDown={(event) => {
				if (event.key === "Enter" || event.key === " ") {
					event.preventDefault();
					onSelect(row);
				}
			}}
			className={cn(
				"group/row h-10 cursor-pointer focus-visible:bg-muted/60 focus-visible:outline-none",
				selected && "bg-(--sidebar-accent)/10 hover:bg-(--sidebar-accent)/15",
			)}
		>
			{columnKeys.map((key) => (
				<Fragment key={key}>{cells[key]}</Fragment>
			))}
		</TableRow>
	);
}
