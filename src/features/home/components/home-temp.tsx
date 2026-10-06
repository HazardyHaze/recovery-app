"use client";

import { useMemo, useState } from "react";
import { ExternalLink, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/empty-state";
import { DataFilter } from "@/components/ui/data-filter";
import { ManageFields } from "@/components/ui/manage-fields";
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
import { accountDetailPath } from "@/lib/routes";
import {
	activeFilterCount,
	applyFilters,
	EMPTY_FILTERS,
	type FilterState,
} from "@/hooks/use-data-filter";
import { AccountDetail } from "@/features/home/components/account-detail";
import { StatCards } from "@/features/home/components/stat-cards";
import {
	HOME_TEMP_COLUMNS,
	HomeTempTable,
} from "@/features/home/components/home-temp-table";
import {
	CASES_PAGE_SIZE,
	type AssignedCase,
	type CaseClassificationOptions,
} from "@/features/home/data";
import { accountFilterColumns } from "@/features/home/filters";
import {
	buildHomeStatOverrides,
	type HomeStats,
} from "@/features/home/stat-overrides";
import { useCaseDetail } from "@/features/home/use-case-detail";

type HomeTempProps = HomeStats & {
	/** Every assigned case, or null when the call failed. */
	cases: AssignedCase[] | null;
	/** Values the classification chips offer; empty lists leave them read-only. */
	classificationOptions?: CaseClassificationOptions;
};

/**
 * Home (Temporary): Home's data and every one of its actions, laid out like
 * NA Cases — the caseload as a wide table, with a case opening in a panel
 * beside it rather than in a fixed split.
 *
 * Same cards, same search and filters (Officer included for admins), and the
 * same detail pane — Call, Add Update, the classification chips and the number
 * picker — with each write patched into the table in place, as Home does.
 */
export function HomeTemp({
	cases,
	classificationOptions,
	...stats
}: HomeTempProps) {
	const [page, setPage] = useState(1);
	const [search, setSearch] = useState("");
	const [filters, setFilters] = useState<FilterState>(EMPTY_FILTERS);
	const [sort, setSort] = useState<SortState>(null);
	const [selectedId, setSelectedId] = useState<string | null>(null);
	// Seeded from the server-rendered list, then patched in place when a write
	// changes a row — there is no endpoint to re-read a single case.
	const [rows, setRows] = useState<AssignedCase[] | null>(cases);

	const { visibleColumns, hidden, setHidden, resetColumns } = useVisibleColumns(
		HOME_TEMP_COLUMNS,
		"home-temp",
	);

	const all = useMemo(() => rows ?? [], [rows]);
	// Officer joins the filters only when the cases span several collectors —
	// i.e. for admins. The same list drives the panel and the filtering.
	const filterColumns = useMemo(() => accountFilterColumns(all), [all]);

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
		return sortRows(
			applyFilters(searched, filters, filterColumns),
			HOME_TEMP_COLUMNS,
			sort,
		);
	}, [all, term, filters, filterColumns, sort]);

	const total = ordered.length;
	const pageCount = Math.max(1, Math.ceil(total / CASES_PAGE_SIZE));
	// Clamped: narrowing the search can leave `page` past the last page.
	const safePage = Math.min(page, pageCount);
	const pageCases = ordered.slice(
		(safePage - 1) * CASES_PAGE_SIZE,
		safePage * CASES_PAGE_SIZE,
	);

	// Read from the rows rather than held as a copy, so a write patched into
	// the list shows in the open panel too.
	const selected = all.find((row) => row.id === selectedId) ?? null;

	// Fetches only while a case is open; nothing loads for a closed panel.
	const caseDetail = useCaseDetail(
		selected?.nric,
		selected?.accountNo,
		selected?.entity,
	);

	/** Applies a change to one case without refetching the list. */
	const patchCase = (id: string, patch: Partial<AssignedCase>) => {
		setRows((current) =>
			(current ?? []).map((item) =>
				item.id === id ? { ...item, ...patch } : item,
			),
		);
	};

	const isNarrowed = term !== "" || activeFilterCount(filters, filterColumns) > 0;

	return (
		<div className="flex min-h-0 flex-1 flex-col gap-4">
			<StatCards overrides={buildHomeStatOverrides(stats)} />

			<div className="flex flex-wrap items-center gap-2">
				<div className="relative w-full sm:max-w-sm">
					<Search className="absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
					<Input
						className="pl-8"
						placeholder="Search name, account no or IC"
						value={search}
						onChange={(event) => {
							setSearch(event.target.value);
							setPage(1);
						}}
					/>
				</div>
				<DataFilter
					columns={filterColumns}
					filters={filters}
					onChange={(next) => {
						setFilters(next);
						setPage(1);
					}}
					// Unfiltered, so the dropdowns keep offering every value in the
					// caseload rather than narrowing as filters are added.
					rows={all}
				/>
				<span className="text-xs text-muted-foreground tabular-nums">
					{isNarrowed
						? `${total.toLocaleString()} of ${all.length.toLocaleString()} cases`
						: `${all.length.toLocaleString()} cases`}
				</span>
				<ManageFields
					className="ml-auto"
					columns={HOME_TEMP_COLUMNS}
					hidden={hidden}
					onChange={setHidden}
					onReset={resetColumns}
				/>
			</div>

			<HomeTempTable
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
				selectedId={selectedId}
				onSelect={(row) => setSelectedId(row.id)}
				empty={
					rows === null ? (
						<EmptyState
							variant="boxed"
							message="Could not load accounts. Check your connection and refresh to try again."
						/>
					) : isNarrowed ? (
						<EmptyState
							variant="boxed"
							message="No accounts match the current search and filters."
							action={
								<Button
									size="sm"
									variant="outline"
									onClick={() => {
										setSearch("");
										setFilters(EMPTY_FILTERS);
										setPage(1);
									}}
								>
									Clear all
								</Button>
							}
						/>
					) : (
						<EmptyState variant="boxed" message="No accounts assigned to you." />
					)
				}
			/>

			{/* The case opens beside the list rather than replacing it, so working
			    down the caseload never loses the officer's place. */}
			<Sheet
				open={selected !== null}
				onOpenChange={(open) => {
					if (!open) setSelectedId(null);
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
								<AccountDetail
									{...caseDetail}
									hasSelection
									rowId={selected.rowId}
									reason={selected.reason}
									acctType={selected.acctType}
									classificationOptions={classificationOptions}
									// Every write patched into the table in place, as on Home.
									onClassificationChange={(patch) => patchCase(selected.id, patch)}
									mobileNumbers={selected.mobileNumbers}
									onNumbersChange={(mobileNumbers) =>
										patchCase(selected.id, { mobileNumbers })
									}
									onRemarkChange={(remark) => patchCase(selected.id, { remark })}
								/>
							</div>
						</>
					) : null}
				</SheetContent>
			</Sheet>
		</div>
	);
}
