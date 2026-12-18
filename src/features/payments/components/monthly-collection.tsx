"use client";

import { useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/empty-state";
import { DataFilter } from "@/components/ui/data-filter";
import { ManageFields } from "@/components/ui/manage-fields";
import { ExportButton, type ExportColumn } from "@/components/ui/export-button";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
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
	applyFilters,
	activeFilterCount,
	EMPTY_FILTERS,
	type FilterColumn,
	type FilterState,
} from "@/hooks/use-data-filter";
import { cn } from "@/lib/utils";
import { getPaymentsByMonth } from "@/features/payments/api";
import {
	cleanRemarks,
	formatPaymentDate,
	MONTHS,
	PAYMENT_ENTITIES,
	PAYMENT_PAGE_SIZE,
	paymentYears,
	type CollectorTotal,
	type CustomerTotal,
	type Payment,
	type PaymentEntity,
} from "@/features/payments/data";

/** The entity select's "both entities" option. */
const ALL_ENTITIES = "ALL";
type EntityChoice = PaymentEntity | typeof ALL_ENTITIES;

const UNASSIGNED = "Unassigned";

const rm = new Intl.NumberFormat("en-MY", {
	minimumFractionDigits: 2,
	maximumFractionDigits: 2,
});
const formatAmount = (value: number) => `RM ${rm.format(value)}`;

type View = "payments" | "collector" | "customer";

const VIEWS: { key: View; label: string }[] = [
	{ key: "payments", label: "Payments" },
	{ key: "collector", label: "By Collector" },
	{ key: "customer", label: "By Customer" },
];

/** The payment list — the nine columns Recovery asked for, then two extras. */
const PAYMENT_COLUMNS: ColumnDef[] = [
	{ key: "no", label: "No.", width: 60, align: "right" },
	{ key: "entity", label: "Entity", width: 80, sortBy: (row: Payment) => row.entity },
	{ key: "dNo", label: "Cust. D.No.", width: 120, sortBy: (row: Payment) => row.dNo },
	{ key: "name", label: "Customer Name", width: 240, sortBy: (row: Payment) => row.name },
	{ key: "officer", label: "Officer", width: 180, sortBy: (row: Payment) => row.officer },
	{ key: "paymentDate", label: "Payment Date", width: 120, sortBy: (row: Payment) => row.paymentDate },
	{ key: "amount", label: "Amount (RM)", width: 140, align: "right", sortBy: (row: Payment) => row.amount },
	{ key: "bank", label: "Bank", width: 100, sortBy: (row: Payment) => row.bank },
	{ key: "remarks", label: "Remarks", width: 220, sortBy: (row: Payment) => cleanRemarks(row.remarks) },
	{ key: "receiptNo", label: "Receipt No", width: 140, sortBy: (row: Payment) => row.receiptNo },
	{ key: "status", label: "Status", width: 130, sortBy: (row: Payment) => row.status },
];

const COLLECTOR_COLUMNS: ColumnDef[] = [
	{ key: "no", label: "No.", width: 60, align: "right" },
	{ key: "officer", label: "Officer", width: 240, sortBy: (row: CollectorTotal) => row.officer },
	{ key: "customers", label: "Customers", width: 120, align: "right", sortBy: (row: CollectorTotal) => row.customers },
	{ key: "payments", label: "Payments", width: 120, align: "right", sortBy: (row: CollectorTotal) => row.payments },
	{ key: "amount", label: "Amount (RM)", width: 160, align: "right", sortBy: (row: CollectorTotal) => row.amount },
];

const CUSTOMER_COLUMNS: ColumnDef[] = [
	{ key: "no", label: "No.", width: 60, align: "right" },
	{ key: "entity", label: "Entity", width: 80, sortBy: (row: CustomerTotal) => row.entity },
	{ key: "dNo", label: "Cust. D.No.", width: 120, sortBy: (row: CustomerTotal) => row.dNo },
	{ key: "name", label: "Customer Name", width: 240, sortBy: (row: CustomerTotal) => row.name },
	{ key: "officer", label: "Officer", width: 180, sortBy: (row: CustomerTotal) => row.officer },
	{ key: "payments", label: "Payments", width: 110, align: "right", sortBy: (row: CustomerTotal) => row.payments },
	{ key: "lastPaymentDate", label: "Last Payment", width: 130, sortBy: (row: CustomerTotal) => row.lastPaymentDate },
	{ key: "amount", label: "Amount (RM)", width: 150, align: "right", sortBy: (row: CustomerTotal) => row.amount },
];

/** Columns exported and summed as money. */
const MONEY = new Set(["amount"]);

/** Narrow the month's payments — composes with the search and entity. */
const FILTERABLE_COLUMNS: FilterColumn<Payment>[] = [
	{ key: "officer", label: "Officer", accessor: (row) => row.officer },
	{ key: "bank", label: "Bank", accessor: (row) => row.bank },
	{ key: "remarks", label: "Remarks", accessor: (row) => cleanRemarks(row.remarks) },
	{ key: "status", label: "Status", accessor: (row) => row.status },
];

function byCollector(rows: Payment[]): CollectorTotal[] {
	const map = new Map<string, { payments: number; customers: Set<string>; amount: number }>();
	for (const row of rows) {
		const officer = row.officer ?? UNASSIGNED;
		const entry = map.get(officer) ?? { payments: 0, customers: new Set<string>(), amount: 0 };
		entry.payments += 1;
		entry.customers.add(`${row.entity}#${row.dNo}`);
		entry.amount += row.amount;
		map.set(officer, entry);
	}
	return [...map].map(([officer, entry]) => ({
		officer,
		payments: entry.payments,
		customers: entry.customers.size,
		amount: entry.amount,
	}));
}

function byCustomer(rows: Payment[]): CustomerTotal[] {
	const map = new Map<string, CustomerTotal>();
	for (const row of rows) {
		const key = `${row.entity}#${row.dNo}`;
		const entry = map.get(key);
		if (entry) {
			entry.payments += 1;
			entry.amount += row.amount;
			if (row.paymentDate > entry.lastPaymentDate) entry.lastPaymentDate = row.paymentDate;
		} else {
			map.set(key, {
				entity: row.entity,
				dNo: row.dNo,
				name: row.name,
				officer: row.officer,
				payments: 1,
				amount: row.amount,
				lastPaymentDate: row.paymentDate,
			});
		}
	}
	return [...map.values()];
}

/** A cell's value for display and export — text, or a number for money. */
function cellValue(row: Payment | CollectorTotal | CustomerTotal, key: string): string | number | null {
	const record = row as Record<string, unknown>;
	switch (key) {
		case "officer":
			return (record.officer as string | null) ?? UNASSIGNED;
		case "paymentDate":
		case "lastPaymentDate":
			return record[key] ? formatPaymentDate(record[key] as string) : null;
		case "remarks":
			return cleanRemarks(record.remarks as string | null);
		default: {
			const value = record[key];
			return typeof value === "number" || typeof value === "string" ? value : null;
		}
	}
}

type MonthlyCollectionProps = {
	/** The opening month's payments, both entities; null when the fetch failed. */
	payments: Payment[] | null;
	/** The opening month, 1–12, and year. */
	month: number;
	year: number;
	loadError?: string | null;
};

export function MonthlyCollection({
	payments,
	month: initialMonth,
	year: initialYear,
	loadError,
}: MonthlyCollectionProps) {
	const { data: session } = useSession();
	const [month, setMonth] = useState(initialMonth);
	const [year, setYear] = useState(initialYear);
	const [entity, setEntity] = useState<EntityChoice>(ALL_ENTITIES);
	const [rows, setRows] = useState<Payment[] | null>(payments);
	const [error, setError] = useState<string | null>(loadError ?? null);
	const [loading, setLoading] = useState(false);

	const [view, setView] = useState<View>("payments");
	const [search, setSearch] = useState("");
	const [filters, setFilters] = useState<FilterState>(EMPTY_FILTERS);
	const [sort, setSort] = useState<SortState>(null);
	const [page, setPage] = useState(1);

	const years = useMemo(() => paymentYears(), []);

	// Each change refetches the month: one entity, or both together.
	const load = async (nextMonth: number, nextYear: number, nextEntity: EntityChoice) => {
		setLoading(true);
		setPage(1);
		try {
			const entities = nextEntity === ALL_ENTITIES ? PAYMENT_ENTITIES : [nextEntity];
			const lists = await Promise.all(
				entities.map((one) => getPaymentsByMonth(one, nextMonth, nextYear, session?.accessToken)),
			);
			setRows(lists.flat());
			setError(null);
		} catch (cause) {
			console.error("Could not load payments", cause);
			setRows(null);
			setError(cause instanceof Error ? cause.message : String(cause));
		} finally {
			setLoading(false);
		}
	};

	const all = useMemo(() => rows ?? [], [rows]);

	// Searched and filtered once; every view is built from the same rows, so a
	// filter on an officer narrows the summaries too.
	const term = search.trim().toLowerCase();
	const matching = useMemo(() => {
		const searched = term
			? all.filter(
					(row) =>
						row.name.toLowerCase().includes(term) ||
						row.dNo.toLowerCase().includes(term) ||
						row.ic.toLowerCase().includes(term) ||
						(row.receiptNo ?? "").toLowerCase().includes(term),
				)
			: all;
		return applyFilters(searched, filters, FILTERABLE_COLUMNS);
	}, [all, term, filters]);

	const columns =
		view === "payments" ? PAYMENT_COLUMNS : view === "collector" ? COLLECTOR_COLUMNS : CUSTOMER_COLUMNS;

	const viewRows = useMemo<(Payment | CollectorTotal | CustomerTotal)[]>(() => {
		if (view === "payments") return matching;
		const summary = view === "collector" ? byCollector(matching) : byCustomer(matching);
		// Biggest collections first until a column is clicked.
		return [...summary].sort((a, b) => b.amount - a.amount);
	}, [view, matching]);

	const ordered = useMemo(() => sortRows(viewRows, columns, sort), [viewRows, columns, sort]);

	const total = ordered.length;
	const pageCount = Math.max(1, Math.ceil(total / PAYMENT_PAGE_SIZE));
	const safePage = Math.min(page, pageCount);
	const pageRows = ordered.slice((safePage - 1) * PAYMENT_PAGE_SIZE, safePage * PAYMENT_PAGE_SIZE);

	const totalAmount = matching.reduce((sum, row) => sum + row.amount, 0);
	const collectors = new Set(matching.map((row) => row.officer ?? UNASSIGNED)).size;

	// Only the payment list's columns can be hidden; the summaries are short.
	const { visibleColumns: visiblePaymentColumns, hidden, setHidden, resetColumns } =
		useVisibleColumns(PAYMENT_COLUMNS, "monthly-collection");
	const visibleColumns = view === "payments" ? visiblePaymentColumns : columns;
	const { widths, setWidth } = useColumnWidths(columns, `monthly-collection-${view}`);

	const exportColumns: ExportColumn[] = visibleColumns
		.filter((column) => column.key !== "no")
		.map((column) => ({
			key: column.key,
			label: column.label,
			kind: MONEY.has(column.key) ? "money" : "text",
			width: Math.max(10, Math.round((widths[column.key] ?? column.width) / 7)),
		}));

	const period = `${MONTHS[month - 1]} ${year}`;
	const viewLabel = VIEWS.find((option) => option.key === view)?.label ?? "";
	const fileName = [
		"Monthly Collection",
		entity === ALL_ENTITIES ? null : entity,
		view === "payments" ? null : viewLabel,
		`${year}-${String(month).padStart(2, "0")}`,
	]
		.filter(Boolean)
		.join(" ");

	const changeView = (next: View) => {
		setView(next);
		setSort(null);
		setPage(1);
	};

	return (
		<Card className="flex min-h-0 flex-1 flex-col gap-0 py-0">
			<CardHeader className="flex flex-row flex-wrap items-center gap-x-6 gap-y-1 border-b py-3">
				<div className="text-sm font-semibold">Monthly Collection · {period}</div>
				<div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground tabular-nums">
					<span>
						Collected{" "}
						<span className="font-semibold text-foreground">{formatAmount(totalAmount)}</span>
					</span>
					<span>
						Payments <span className="font-semibold text-foreground">{matching.length.toLocaleString()}</span>
					</span>
					<span>
						Customers{" "}
						<span className="font-semibold text-foreground">
							{new Set(matching.map((row) => `${row.entity}#${row.dNo}`)).size.toLocaleString()}
						</span>
					</span>
					<span>
						Collectors <span className="font-semibold text-foreground">{collectors.toLocaleString()}</span>
					</span>
				</div>
			</CardHeader>

			<CardContent className="flex min-h-0 flex-1 flex-col gap-3 py-4">
				<div className="flex flex-wrap items-center gap-2">
					<Select
						value={String(month)}
						onValueChange={(value) => {
							const next = Number(value);
							setMonth(next);
							void load(next, year, entity);
						}}
					>
						<SelectTrigger className="w-32" aria-label="Month">
							<SelectValue>{(value: string) => MONTHS[Number(value) - 1]}</SelectValue>
						</SelectTrigger>
						<SelectContent>
							{MONTHS.map((label, index) => (
								<SelectItem key={label} value={String(index + 1)}>
									{label}
								</SelectItem>
							))}
						</SelectContent>
					</Select>
					<Select
						value={String(year)}
						onValueChange={(value) => {
							const next = Number(value);
							setYear(next);
							void load(month, next, entity);
						}}
					>
						<SelectTrigger className="w-24" aria-label="Year">
							<SelectValue>{(value: string) => value}</SelectValue>
						</SelectTrigger>
						<SelectContent>
							{years.map((option) => (
								<SelectItem key={option} value={String(option)}>
									{option}
								</SelectItem>
							))}
						</SelectContent>
					</Select>
					<Select
						value={entity}
						onValueChange={(value) => {
							const next = (value as EntityChoice) ?? ALL_ENTITIES;
							setEntity(next);
							void load(month, year, next);
						}}
					>
						<SelectTrigger className="w-32" aria-label="Entity">
							<SelectValue>
								{(value: string) => (value === ALL_ENTITIES ? "JP + KWW" : value)}
							</SelectValue>
						</SelectTrigger>
						<SelectContent>
							<SelectItem value={ALL_ENTITIES}>JP + KWW</SelectItem>
							{PAYMENT_ENTITIES.map((option) => (
								<SelectItem key={option} value={option}>
									{option}
								</SelectItem>
							))}
						</SelectContent>
					</Select>

					<div className="relative w-full sm:max-w-xs">
						<Search className="absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
						<Input
							className="pl-8"
							placeholder="Search name, D.No, IC or receipt"
							value={search}
							onChange={(event) => {
								setSearch(event.target.value);
								setPage(1);
							}}
						/>
					</div>

					<div className="inline-flex h-8 items-center gap-0.5 rounded-lg bg-muted p-[3px]">
						{VIEWS.map((option) => (
							<button
								key={option.key}
								type="button"
								onClick={() => changeView(option.key)}
								aria-pressed={view === option.key}
								className={cn(
									"h-full rounded-md px-2.5 text-xs font-medium whitespace-nowrap transition-all",
									view === option.key
										? "bg-background text-foreground shadow-sm dark:bg-input/30"
										: "text-foreground/60 hover:text-foreground",
								)}
							>
								{option.label}
							</button>
						))}
					</div>

					<div className="ml-auto flex items-center gap-2">
						<DataFilter
							columns={FILTERABLE_COLUMNS}
							filters={filters}
							onChange={(next) => {
								setFilters(next);
								setPage(1);
							}}
							rows={all}
						/>
						{view === "payments" ? (
							<ManageFields
								columns={PAYMENT_COLUMNS}
								hidden={hidden}
								onChange={setHidden}
								onReset={resetColumns}
							/>
						) : null}
						<ExportButton
							columns={exportColumns}
							rows={ordered}
							pageRows={pageRows}
							value={cellValue}
							fileName={fileName}
						/>
					</div>
				</div>

				{loading ? (
					<p className="py-10 text-center text-sm text-muted-foreground">Loading {period} payments…</p>
				) : rows === null ? (
					<EmptyState
						variant="boxed"
						message={`Could not load payments.${error ? ` ${error}` : ""}`}
					/>
				) : total === 0 ? (
					activeFilterCount(filters, FILTERABLE_COLUMNS) > 0 || term ? (
						<EmptyState
							variant="boxed"
							message="No payments match the current search and filters."
							action={
								<Button
									size="sm"
									variant="outline"
									onClick={() => {
										setFilters(EMPTY_FILTERS);
										setSearch("");
									}}
								>
									Clear filters
								</Button>
							}
						/>
					) : (
						<EmptyState variant="boxed" message={`No payments recorded for ${period}.`} />
					)
				) : (
					<>
						<div className="flex min-h-0 flex-1 flex-col rounded-lg border">
							<Table
								containerClassName="scrollbar-thin min-h-0 flex-1 overflow-auto"
								className="table-fixed [&_td]:border-r [&_td:last-child]:border-r-0 [&_th]:border-r [&_th:last-child]:border-r-0"
							>
								<colgroup>
									{visibleColumns.map((column) => (
										<col key={column.key} style={{ width: `${widths[column.key] ?? column.width}px` }} />
									))}
								</colgroup>
								<TableHeader className="sticky top-0 z-10 bg-muted dark:bg-background">
									{/* Total over every matching row, not just this page. */}
									<TableRow className="border-b-0 hover:bg-transparent">
										{visibleColumns.map((column, index) => (
											<TableHead
												key={column.key}
												className="h-8 text-right text-xs font-semibold whitespace-nowrap text-foreground tabular-nums"
											>
												{MONEY.has(column.key) ? (
													<span title={`Total of all ${matching.length} matching payments`}>
														{formatAmount(totalAmount)}
													</span>
												) : index === 0 ? (
													<span className="text-[0.6875rem] font-medium tracking-wider text-muted-foreground uppercase">
														Σ
													</span>
												) : null}
											</TableHead>
										))}
									</TableRow>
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
									{pageRows.map((row, index) => (
										<TableRow
											key={
												"rowId" in row
													? row.rowId
													: "dNo" in row
														? `${row.entity}#${row.dNo}`
														: row.officer
											}
										>
											{visibleColumns.map((column) => {
												if (column.key === "no") {
													return (
														<TableCell
															key="no"
															className="text-right text-xs text-muted-foreground tabular-nums"
														>
															{(safePage - 1) * PAYMENT_PAGE_SIZE + index + 1}
														</TableCell>
													);
												}
												const value = cellValue(row, column.key);
												const text =
													typeof value === "number"
														? MONEY.has(column.key)
															? rm.format(value)
															: value.toLocaleString()
														: value;
												return (
													<TableCell
														key={column.key}
														title={typeof text === "string" ? text : undefined}
														className={cn(
															"truncate",
															column.align === "right" && "text-right tabular-nums",
															column.key === "officer" && value === UNASSIGNED && "text-muted-foreground",
														)}
													>
														{text ?? <span className="text-muted-foreground">—</span>}
													</TableCell>
												);
											})}
										</TableRow>
									))}
								</TableBody>
							</Table>
						</div>

						{pageCount > 1 ? (
							<div className="flex items-center justify-between gap-2">
								<span className="text-xs text-muted-foreground tabular-nums">
									Page {safePage.toLocaleString()} of {pageCount.toLocaleString()} ·{" "}
									{total.toLocaleString()} rows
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
	);
}
