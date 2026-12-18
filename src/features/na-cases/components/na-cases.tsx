"use client";

import { useMemo, useState } from "react";
import { CircleDashed, ExternalLink, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/empty-state";
import { DataFilter } from "@/components/ui/data-filter";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { ManageFields } from "@/components/ui/manage-fields";
import { ExportButton } from "@/components/ui/export-button";
import {
	Sheet,
	SheetClose,
	SheetContent,
	SheetDescription,
	SheetTitle,
} from "@/components/ui/sheet";
import {
	nextSort,
	sortRows,
	useVisibleColumns,
	type SortState,
} from "@/components/ui/resizable-header";
import { cn } from "@/lib/utils";
import { accountDetailPath } from "@/lib/routes";
import {
	applyFilters,
	activeFilterCount,
	EMPTY_FILTERS,
	type FilterState,
} from "@/hooks/use-data-filter";
import { COLUMNS, NaCaseTable } from "@/features/na-cases/components/na-case-table";
import { FILTERABLE_COLUMNS } from "@/features/na-cases/filters";
import { NA_CASE_PAGE_SIZE, type NaCase } from "@/features/na-cases/data";

/** A case's exported value for a column — what the cell shows, as text. */
function exportValue(row: NaCase, key: string): string | null {
	switch (key) {
		case "customer":
			return row.name;
		case "ic":
			return row.nric;
		case "accountNo":
			return row.accountNo;
		case "entity":
			return row.entity;
		case "blCode":
			return row.blCode;
		case "aging":
			return row.agingMonth;
		case "reason":
			return row.reason;
		case "acctType":
			return row.acctType;
		case "assignedTo":
			return row.officerName || row.officerId || "Unassigned";
		default:
			return null;
	}
}

/** The entity select's "no entity filter" option. */
const ALL_ENTITIES = "__all_entities__";

type NaCasesProps = {
	/** Every NA case, fetched by the page; null when the call failed. */
	cases: NaCase[] | null;
	/** Why the server-side fetch failed, shown inline rather than only logged. */
	loadError?: string | null;
	/**
	 * Renders a case's full detail in the side panel. Passed in by the route,
	 * which may import the home feature's pane; this feature does not.
	 */
	renderDetail: (row: NaCase) => React.ReactNode;
};

export function NaCases({ cases, loadError, renderDetail }: NaCasesProps) {
	const [page, setPage] = useState(1);
	const [search, setSearch] = useState("");
	const [filters, setFilters] = useState<FilterState>(EMPTY_FILTERS);
	const [sort, setSort] = useState<SortState>(null);
	const [selected, setSelected] = useState<NaCase | null>(null);

	const { visibleColumns, hidden, setHidden, resetColumns } = useVisibleColumns(
		COLUMNS,
		"na-cases",
	);

	const all = useMemo(() => cases ?? [], [cases]);

	// The entity select and banner chips own filters.entity. Applied here
	// rather than through FILTERABLE_COLUMNS, which leaves Entity out so the
	// filter panel doesn't repeat the select beside it. Matches the chips'
	// "Unknown" label for rows with no entity.
	const entity = filters.entity;

	// Searched, filtered, then sorted — all in memory over the one response.
	const term = search.trim().toLowerCase();
	const ordered = useMemo(() => {
		const searched = term
			? all.filter(
					(row) =>
						row.name.toLowerCase().includes(term) ||
						row.accountNo.toLowerCase().includes(term) ||
						row.nric.toLowerCase().includes(term),
				)
			: all;
		const inEntity = entity
			? searched.filter((row) => (row.entity || "Unknown") === entity)
			: searched;
		return sortRows(
			applyFilters(inEntity, filters, FILTERABLE_COLUMNS),
			COLUMNS,
			sort,
		);
	}, [all, term, entity, filters, sort]);

	const total = ordered.length;
	const pageCount = Math.max(1, Math.ceil(total / NA_CASE_PAGE_SIZE));
	// Clamped: narrowing the search can leave `page` past the last page.
	const safePage = Math.min(page, pageCount);
	const pageCases = ordered.slice(
		(safePage - 1) * NA_CASE_PAGE_SIZE,
		safePage * NA_CASE_PAGE_SIZE,
	);

	// Case count per entity, biggest first — the summary's chips.
	const byEntity = useMemo(() => {
		const counts = new Map<string, number>();
		for (const row of all) {
			const entity = row.entity || "Unknown";
			counts.set(entity, (counts.get(entity) ?? 0) + 1);
		}
		return [...counts.entries()].sort((a, b) => b[1] - a[1]);
	}, [all]);

	const filterCount = activeFilterCount(filters, FILTERABLE_COLUMNS);
	const isNarrowed = filterCount > 0 || term !== "" || Boolean(entity);

	const resetPageWith = <T,>(apply: (value: T) => void) => (value: T) => {
		apply(value);
		setPage(1);
	};
	const changeFilters = resetPageWith(setFilters);

	return (
		<div className="flex min-h-0 flex-1 flex-col gap-4">
			{/* Summary banner: the one place the total lives on this page, with
			    the entity split as chips that double as a quick filter. */}
			<section className="relative overflow-hidden rounded-xl border bg-linear-to-br from-(--sidebar-accent)/12 via-card to-card p-5">
				<div className="flex flex-wrap items-end justify-between gap-4">
					<div className="flex items-center gap-4">
						<div className="flex size-12 items-center justify-center rounded-xl bg-(--sidebar-accent)/15 text-(--sidebar-accent)">
							<CircleDashed className="size-6" />
						</div>
						<div>
							<p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
								NA Cases
							</p>
							<p className="text-4xl leading-tight font-semibold tabular-nums">
								{cases === null ? "—" : all.length.toLocaleString()}
							</p>
							<p className="text-xs text-muted-foreground tabular-nums">
								{cases === null
									? "Count unavailable"
									: isNarrowed
										? `${total.toLocaleString()} match your search and filters`
										: "Total cases"}
							</p>
						</div>
					</div>

					{byEntity.length > 1 ? (
						<div className="flex flex-wrap gap-2">
							{byEntity.map(([entity, count]) => {
								const active = filters.entity === entity;
								return (
									<button
										key={entity}
										type="button"
										aria-pressed={active}
										onClick={() => {
											// Toggling off removes the key: an absent key is
											// what the filter hook reads as "not filtering".
											const next = { ...filters };
											if (active) delete next.entity;
											else next.entity = entity;
											changeFilters(next);
										}}
										className={cn(
											"flex items-center gap-2 rounded-full border px-3 py-1 text-xs transition-colors focus-visible:ring-2 focus-visible:ring-(--sidebar-accent) focus-visible:outline-none",
											active
												? "border-(--sidebar-accent) bg-(--sidebar-accent) text-(--sidebar-accent-foreground)"
												: "bg-background/60 hover:bg-background",
										)}
									>
										<span className="font-medium">{entity}</span>
										<span className="tabular-nums opacity-80">
											{count.toLocaleString()}
										</span>
									</button>
								);
							})}
						</div>
					) : null}
				</div>
			</section>

			{loadError ? (
				<p className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
					{loadError}
				</p>
			) : null}

			<div className="flex flex-wrap items-center gap-2">
				<div className="relative w-full sm:max-w-sm">
					<Search className="absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
					<Input
						className="pl-8"
						placeholder="Search name, account no or IC"
						value={search}
						onChange={(event) => resetPageWith(setSearch)(event.target.value)}
					/>
				</div>
				{/* Every entity by default. Narrowed in memory rather than by asking
				    the endpoint per entity: the default response already holds them
				    all, so switching is instant. Shares its key with the banner chips
				    and the filter panel, so all three stay in step. */}
				<Select
					value={filters.entity ?? ALL_ENTITIES}
					onValueChange={(value) => {
						const next = { ...filters };
						if (!value || value === ALL_ENTITIES) delete next.entity;
						else next.entity = value;
						changeFilters(next);
					}}
				>
					<SelectTrigger className="w-40">
						<SelectValue>
							{() => filters.entity || "All entities"}
						</SelectValue>
					</SelectTrigger>
					<SelectContent>
						<SelectItem value={ALL_ENTITIES}>All entities</SelectItem>
						{byEntity.map(([entity]) => (
							<SelectItem key={entity} value={entity}>
								{entity}
							</SelectItem>
						))}
					</SelectContent>
				</Select>
				<DataFilter
					columns={FILTERABLE_COLUMNS}
					filters={filters}
					// The panel's Clear all resets only what the panel shows; the
					// entity chosen beside it stays.
					onChange={(next) =>
						changeFilters(entity ? { ...next, entity } : next)
					}
					rows={all}
				/>
				<ManageFields
					className="ml-auto"
					columns={COLUMNS}
					hidden={hidden}
					onChange={setHidden}
					onReset={resetColumns}
				/>
				<ExportButton
					// The columns shown, in order — less the row number and the link.
					columns={visibleColumns
						.filter((column) => column.key !== "no" && column.key !== "open")
						.map((column) => ({ key: column.key, label: column.label }))}
					rows={ordered}
					pageRows={pageCases}
					value={exportValue}
					fileName={entity ? `NA Cases ${entity}` : "NA Cases"}
				/>
			</div>

			<NaCaseTable
				cases={pageCases}
				total={total}
				page={safePage}
				pageCount={pageCount}
				onPageChange={setPage}
				sort={sort}
				onSortChange={(key) => {
					setSort((current) => nextSort(current, key));
					setPage(1);
				}}
				visibleColumns={visibleColumns}
				selectedId={selected?.id ?? null}
				onSelect={setSelected}
				empty={
					cases === null ? (
						<EmptyState
							variant="boxed"
							message="NA cases couldn't be loaded."
						/>
					) : isNarrowed ? (
						<EmptyState
							variant="boxed"
							message="No NA cases match the current search and filters."
							action={
								<Button
									size="sm"
									variant="outline"
									onClick={() => {
										setSearch("");
										changeFilters(EMPTY_FILTERS);
									}}
								>
									Clear all
								</Button>
							}
						/>
					) : (
						<EmptyState variant="boxed" message="No NA cases." />
					)
				}
			/>

			{/* The case opens beside the list rather than replacing it, so working
			    down the queue never loses the officer's place. */}
			<Sheet
				open={selected !== null}
				onOpenChange={(open) => {
					if (!open) setSelected(null);
				}}
			>
				<SheetContent
					side="right"
					showCloseButton={false}
					className="w-full gap-0 p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-[min(72rem,94vw)]"
				>
					{selected ? (
						<>
							<div className="flex items-center justify-between gap-3 border-b px-4 py-3">
								<div className="min-w-0">
									<SheetTitle className="truncate">
										{selected.name || selected.accountNo}
									</SheetTitle>
									<SheetDescription className="truncate text-xs tabular-nums">
										{[selected.accountNo, selected.entity, selected.nric]
											.filter(Boolean)
											.join(" · ")}
									</SheetDescription>
								</div>
								<div className="flex shrink-0 items-center gap-1">
									<Button
										size="sm"
										variant="ghost"
										nativeButton={false}
										render={
											<a
												href={accountDetailPath({
													entity: selected.entity,
													accountNo: selected.accountNo,
													nric: selected.nric,
													rowId: selected.rowId,
													reason: selected.reason,
													acctType: selected.acctType,
												})}
												target="_blank"
												rel="noopener noreferrer"
											/>
										}
									>
										<ExternalLink />
										Open in new tab
									</Button>
									<SheetClose
										render={<Button size="icon-sm" variant="ghost" />}
										aria-label="Close"
									>
										<X />
									</SheetClose>
								</div>
							</div>
							{/* Keyed by case so moving to another row starts the pane
							    fresh rather than flashing the previous customer. */}
							<div
								key={selected.id}
								className="flex min-h-0 flex-1 flex-col overflow-y-auto p-3"
							>
								{renderDetail(selected)}
							</div>
						</>
					) : null}
				</SheetContent>
			</Sheet>
		</div>
	);
}
