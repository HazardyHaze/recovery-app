"use client";

import { Fragment, useMemo, useState } from "react";
import Link from "next/link";
import {
	ChevronLeft,
	ChevronRight,
	FileText,
	Search,
	Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/empty-state";
import { DataFilter } from "@/components/ui/data-filter";
import { ManageFields } from "@/components/ui/manage-fields";
import {
	Table,
	TableBody,
	TableCell,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import {
	nextSort,
	ResizableHead,
	sortRows,
	useColumnWidths,
	useVisibleColumns,
	type ColumnDef,
	type SortState,
} from "@/components/ui/resizable-header";
import {
	activeFilterCount,
	applyFilters,
	EMPTY_FILTERS,
	type FilterState,
} from "@/hooks/use-data-filter";
import { FILTERABLE_COLUMNS } from "@/features/insolvency/filters";
import {
	formatRM,
	INSOLVENCY_PAGE_SIZE,
	insolvencyCasePath,
	type InsolvencyCase,
} from "@/features/insolvency/data";

/** Columns in render order; the row's cells follow the same keys. */
const COLUMNS: ColumnDef[] = [
	{ key: "entity", label: "Entity", width: 80, sortBy: (r: InsolvencyCase) => r.entity },
	{ key: "dNo", label: "DNo", width: 130, sortBy: (r: InsolvencyCase) => r.dNo },
	{ key: "blCode", label: "BL Code", width: 100, sortBy: (r: InsolvencyCase) => r.blCode },
	{ key: "ic", label: "IC", width: 140, sortBy: (r: InsolvencyCase) => r.ic },
	{ key: "name", label: "Name", width: 220, sortBy: (r: InsolvencyCase) => r.name },
	{
		key: "loanAmount",
		label: "Loan Amount",
		width: 130,
		align: "right",
		sortBy: (r: InsolvencyCase) => r.loanAmount,
	},
	{
		key: "claimed",
		label: "Claimed",
		width: 130,
		align: "right",
		sortBy: (r: InsolvencyCase) => r.claimed,
	},
	{
		key: "bankruptDate",
		label: "Bankrupt Date",
		width: 120,
		sortBy: (r: InsolvencyCase) => r.bankruptDate,
	},
	{
		key: "bankruptRefNo",
		label: "Bankrupt Ref No",
		width: 160,
		sortBy: (r: InsolvencyCase) => r.bankruptRefNo,
	},
	// Statuses rather than a stage: the list carries no stage dates, so how far
	// a case has got is only known on its own page.
	{
		key: "insolvencyStatus",
		label: "Insolvency Status",
		width: 150,
		sortBy: (r: InsolvencyCase) => r.insolvencyStatus,
	},
	{
		key: "juaraStatus",
		label: "Juara Status",
		width: 150,
		sortBy: (r: InsolvencyCase) => r.juaraStatus,
	},
	{
		key: "insolvencyState",
		label: "MDI State",
		width: 120,
		sortBy: (r: InsolvencyCase) => r.insolvencyState,
	},
];

/** A muted dash wherever there is no value. */
function orDash(value: string | null | undefined) {
	return value ? value : <span className="text-muted-foreground">—</span>;
}

type InsolvencyListProps = {
	/** Every case; null when the call failed or isn't connected yet. */
	cases: InsolvencyCase[] | null;
	/** Why there are no cases, shown inline. */
	loadError?: string | null;
};

/**
 * The Insolvency page: two totals, then every case in a filterable list whose
 * DNo opens that case's workflow.
 */
export function InsolvencyList({ cases, loadError }: InsolvencyListProps) {
	const [page, setPage] = useState(1);
	const [search, setSearch] = useState("");
	const [filters, setFilters] = useState<FilterState>(EMPTY_FILTERS);
	const [sort, setSort] = useState<SortState>(null);

	const { widths, setWidth } = useColumnWidths(COLUMNS, "insolvency");
	const { visibleColumns, hidden, setHidden, resetColumns } = useVisibleColumns(
		COLUMNS,
		"insolvency",
	);

	const all = useMemo(() => cases ?? [], [cases]);
	const term = search.trim().toLowerCase();
	const ordered = useMemo(() => {
		const searched = term
			? all.filter(
					(row) =>
						row.name.toLowerCase().includes(term) ||
						row.dNo.toLowerCase().includes(term) ||
						row.ic.toLowerCase().includes(term),
				)
			: all;
		return sortRows(applyFilters(searched, filters, FILTERABLE_COLUMNS), COLUMNS, sort);
	}, [all, term, filters, sort]);

	const total = ordered.length;
	const pageCount = Math.max(1, Math.ceil(total / INSOLVENCY_PAGE_SIZE));
	const safePage = Math.min(page, pageCount);
	const pageRows = ordered.slice(
		(safePage - 1) * INSOLVENCY_PAGE_SIZE,
		safePage * INSOLVENCY_PAGE_SIZE,
	);

	const totalClaimed = all.reduce((sum, row) => sum + (row.claimed ?? 0), 0);
	const isNarrowed = term !== "" || activeFilterCount(filters, FILTERABLE_COLUMNS) > 0;

	const cells = (row: InsolvencyCase): Record<string, React.ReactNode> => ({
		entity: <TableCell>{orDash(row.entity)}</TableCell>,
		dNo: (
			<TableCell className="tabular-nums">
				<Link
					href={insolvencyCasePath(row.entity, row.dNo)}
					className="font-medium text-(--sidebar-accent) underline-offset-4 hover:underline dark:text-blue-400"
				>
					{row.dNo}
				</Link>
			</TableCell>
		),
		blCode: <TableCell>{orDash(row.blCode)}</TableCell>,
		ic: <TableCell className="tabular-nums">{orDash(row.ic)}</TableCell>,
		name: (
			<TableCell className="truncate" title={row.name}>
				{orDash(row.name)}
			</TableCell>
		),
		loanAmount: (
			<TableCell className="text-right tabular-nums">
				{row.loanAmount === null ? orDash(null) : formatRM(row.loanAmount)}
			</TableCell>
		),
		claimed: (
			<TableCell className="text-right tabular-nums">
				{row.claimed === null ? orDash(null) : formatRM(row.claimed)}
			</TableCell>
		),
		bankruptDate: (
			<TableCell className="tabular-nums">{orDash(row.bankruptDate)}</TableCell>
		),
		bankruptRefNo: <TableCell>{orDash(row.bankruptRefNo)}</TableCell>,
		insolvencyStatus: (
			<TableCell className="truncate">{orDash(row.insolvencyStatus)}</TableCell>
		),
		juaraStatus: <TableCell className="truncate">{orDash(row.juaraStatus)}</TableCell>,
		insolvencyState: (
			<TableCell className="truncate">{orDash(row.insolvencyState)}</TableCell>
		),
	});

	return (
		<div className="flex min-h-0 flex-1 flex-col gap-4">
			{/* Two totals only — Total Approved and Total Paid were dropped on
			    Kishen's feedback, and the stage chart with them. */}
			<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:max-w-2xl">
				<StatCard
					icon={Users}
					label="Total Cases"
					value={cases === null ? "—" : all.length.toLocaleString()}
				/>
				<StatCard
					icon={FileText}
					label="Total Claimed (RM)"
					value={cases === null ? "—" : formatRM(totalClaimed)}
				/>
			</div>

			{loadError ? (
				<p className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
					{loadError}
				</p>
			) : null}

			<Card className="flex min-h-0 flex-1 flex-col gap-0 py-0">
				<div className="flex flex-wrap items-center gap-2 border-b p-4">
					<h2 className="mr-2 text-sm font-semibold">
						List of Cases{" "}
						<span className="text-muted-foreground tabular-nums">
							({total.toLocaleString()})
						</span>
					</h2>
					<div className="relative w-full sm:max-w-xs">
						<Search className="absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
						<Input
							className="pl-8"
							placeholder="Search name, DNo or IC"
							value={search}
							onChange={(event) => {
								setSearch(event.target.value);
								setPage(1);
							}}
						/>
					</div>
					<DataFilter
						columns={FILTERABLE_COLUMNS}
						filters={filters}
						onChange={(next) => {
							setFilters(next);
							setPage(1);
						}}
						rows={all}
					/>
					<ManageFields
						className="ml-auto"
						columns={COLUMNS}
						hidden={hidden}
						onChange={setHidden}
						onReset={resetColumns}
					/>
				</div>

				<CardContent className="flex min-h-0 flex-1 flex-col gap-3 p-4">
					{total === 0 ? (
						<EmptyState
							variant="boxed"
							message={
								cases === null
									? "Insolvency cases couldn't be loaded."
									: isNarrowed
										? "No cases match the current search and filters."
										: "No insolvency cases."
							}
						/>
					) : (
						<>
							<div className="flex min-h-0 flex-1 flex-col rounded-lg border">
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
									<TableHeader className="sticky top-0 z-10 bg-muted dark:bg-background">
										<TableRow className="[&>th]:whitespace-nowrap">
											{visibleColumns.map((column) => (
												<ResizableHead
													key={column.key}
													column={column}
													width={widths[column.key] ?? column.width}
													onResize={setWidth}
													sort={sort}
													onSort={(key) => {
														setSort((current) => nextSort(current, key));
														setPage(1);
													}}
												/>
											))}
										</TableRow>
									</TableHeader>
									<TableBody>
										{pageRows.map((row) => {
											const rowCells = cells(row);
											return (
												<TableRow key={row.id}>
													{visibleColumns.map((column) => (
														<Fragment key={column.key}>
															{rowCells[column.key]}
														</Fragment>
													))}
												</TableRow>
											);
										})}
									</TableBody>
								</Table>
							</div>
							{pageCount > 1 ? (
								<div className="flex items-center justify-between gap-2">
									<span className="text-xs text-muted-foreground tabular-nums">
										Page {safePage.toLocaleString()} of{" "}
										{pageCount.toLocaleString()} · {total.toLocaleString()} cases
									</span>
									<div className="flex items-center gap-1">
										<Button
											size="xs"
											variant="outline"
											disabled={safePage <= 1}
											onClick={() => setPage(safePage - 1)}
											aria-label="Previous page"
										>
											<ChevronLeft />
										</Button>
										<Button
											size="xs"
											variant="outline"
											disabled={safePage >= pageCount}
											onClick={() => setPage(safePage + 1)}
											aria-label="Next page"
										>
											<ChevronRight />
										</Button>
									</div>
								</div>
							) : null}
						</>
					)}
				</CardContent>
			</Card>
		</div>
	);
}

function StatCard({
	icon: Icon,
	label,
	value,
}: {
	icon: typeof Users;
	label: string;
	value: string;
}) {
	return (
		<Card>
			<CardContent className="flex items-center gap-3">
				<div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400">
					<Icon className="size-5" />
				</div>
				<div className="min-w-0">
					<p className="text-xs text-muted-foreground">{label}</p>
					<p className="truncate text-xl font-semibold tabular-nums">{value}</p>
				</div>
			</CardContent>
		</Card>
	);
}
