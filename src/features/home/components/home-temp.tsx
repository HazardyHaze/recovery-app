"use client";

import { useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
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
	useVisibleColumns,
	type SortState,
} from "@/components/ui/resizable-header";
import { accountDetailPath } from "@/lib/routes";
import { cn } from "@/lib/utils";
import {
	activeFilterCount,
	EMPTY_FILTERS,
	type FilterState,
} from "@/hooks/use-data-filter";
import { getCaseFacets, getCasePage } from "@/features/home/api";
import { AccountDetail } from "@/features/home/components/account-detail";
import { LiveStatCards } from "@/features/home/components/live-stat-cards";
import {
	HOME_TEMP_COLUMNS,
	HomeTempTable,
	NEW_CASE_COLUMNS,
} from "@/features/home/components/home-temp-table";
import {
	CASES_PAGE_SIZE,
	DEFAULT_NEW_CASE_RANGE,
	NEW_CASE_RANGES,
	NEWEST_ASSIGNED,
	assignedFromFor,
	casePageRequest,
	type NewCaseRangeKey,
	type AssignedCase,
	type CaseClassificationOptions,
	type CaseFacets,
	type CasePage,
	type CasePageRequest,
} from "@/features/home/data";
import {
	facetOptions,
	pagedFilterColumns,
	toPageFilters,
} from "@/features/home/filters";
import type { HomeStatSources } from "@/features/home/stat-overrides";
import { useCaseDetail } from "@/features/home/use-case-detail";

/** How long typing in the search box settles before it searches. */
const SEARCH_DELAY_MS = 300;

/** Identifies a request, so a response can be matched to what's on screen. */
const keyOf = (request: CasePageRequest) => JSON.stringify(request);

/** Nothing to draw options from: the panel takes them from the facets. */
const NO_ROWS: AssignedCase[] = [];

type HomeTempProps = {
	/** The card figures, still loading — each card fills in on its own. None on New Case. */
	stats?: HomeStatSources;
	/** The request the server already answered, so it isn't fetched again. */
	firstRequest: CasePageRequest;
	/** That first page, or null when the call failed. */
	firstPage: CasePage | null;
	/**
	 * "newCase": New Case on the same list — its Today / Last 7 days window,
	 * an Assigned At column, newest assignment first, and no stat cards.
	 */
	variant?: "home" | "newCase";
	/** Values the classification chips offer; empty lists leave them read-only. */
	classificationOptions?: CaseClassificationOptions;
};

/**
 * Home (Temporary): Home's data and every one of its actions, laid out like
 * NA Cases — the caseload as a wide table, with a case opening in a panel
 * beside it rather than in a fixed split.
 *
 * The list is paged on the backend (list-of-cases/page): only the page on
 * screen is downloaded, and search, filters and sorting run there too, so the
 * page no longer waits for all ~3,500 cases. The filter panel's options come
 * from list-of-cases/facets, fetched once.
 *
 * Same cards, same search and filters (Officer included for admins), and the
 * same detail pane — Call, Add Update, the classification chips and the number
 * picker — with each write patched into the table in place, as Home does.
 */
export function HomeTemp({
	firstRequest,
	firstPage,
	classificationOptions,
	stats,
	variant = "home",
}: HomeTempProps) {
	const newCase = variant === "newCase";
	const columns = newCase ? NEW_CASE_COLUMNS : HOME_TEMP_COLUMNS;
	const storageKey = newCase ? "new-case-list" : "home-temp";
	const { data: session } = useSession();
	const accessToken = session?.accessToken;

	const [page, setPage] = useState(1);
	const [search, setSearch] = useState("");
	// What is actually searched for — the box, once typing settles.
	const [searchTerm, setSearchTerm] = useState("");
	const [filters, setFilters] = useState<FilterState>(EMPTY_FILTERS);
	const [sort, setSort] = useState<SortState>(newCase ? NEWEST_ASSIGNED : null);
	// New Case's window; ignored on Home (Temp).
	const [range, setRange] = useState<NewCaseRangeKey>(DEFAULT_NEW_CASE_RANGE);
	const [facets, setFacets] = useState<CaseFacets | null>(null);
	// The open case. Held as its own copy, so it stays open across pages.
	const [selected, setSelected] = useState<AssignedCase | null>(null);

	// The page on screen and the request it answers. While a newer request is
	// out, this one stays up, dimmed — rather than blanking the table.
	const [shown, setShown] = useState<{
		key: string;
		cases: AssignedCase[];
		total: number;
	}>(() => ({
		key: keyOf(firstRequest),
		cases: firstPage?.cases ?? [],
		total: firstPage?.total ?? 0,
	}));
	const [failedKey, setFailedKey] = useState<string | null>(
		firstPage ? null : keyOf(firstRequest),
	);
	// Bumped by "Try again", so the same request is sent once more.
	const [attempt, setAttempt] = useState(0);

	const { visibleColumns, hidden, setHidden, resetColumns } = useVisibleColumns(
		columns,
		storageKey,
	);

	useEffect(() => {
		const timer = setTimeout(() => setSearchTerm(search.trim()), SEARCH_DELAY_MS);
		return () => clearTimeout(timer);
	}, [search]);

	// The filter options, once per visit; the panel fills in when they land.
	useEffect(() => {
		if (!accessToken) return;
		let active = true;
		getCaseFacets(accessToken)
			.then((next) => {
				if (active) setFacets(next);
			})
			.catch((error) => console.error("Could not load the case filters", error));
		return () => {
			active = false;
		};
	}, [accessToken]);

	const filterColumns = useMemo(() => pagedFilterColumns(facets), [facets]);
	const options = useMemo(() => facetOptions(facets), [facets]);

	const days = NEW_CASE_RANGES.find((option) => option.key === range)?.days ?? null;
	const request = useMemo<CasePageRequest>(
		() =>
			casePageRequest({
				page,
				search: searchTerm,
				filters: toPageFilters(filters, facets),
				sort,
				assignedFrom: newCase ? assignedFromFor(days) : null,
			}),
		[page, searchTerm, filters, facets, sort, newCase, days],
	);
	const requestKey = keyOf(request);

	// Fetches the requested page unless it's already on screen. A newer request
	// cancels this one, so a slow answer can never replace a later one.
	useEffect(() => {
		if (!accessToken || requestKey === shown.key) return;
		// Read so a retry re-runs this effect for the same request.
		void attempt;
		const controller = new AbortController();
		getCasePage(request, accessToken, controller.signal)
			.then((result) => {
				setShown({ key: requestKey, ...result });
				setFailedKey(null);
			})
			.catch((error) => {
				if (controller.signal.aborted) return;
				console.error("Could not load the case list page", error);
				setFailedKey(requestKey);
			});
		return () => controller.abort();
	}, [accessToken, request, requestKey, shown.key, attempt]);

	const loading = requestKey !== shown.key && failedKey !== requestKey;
	const failed = failedKey === requestKey;

	const total = shown.total;
	const pageCount = Math.max(1, Math.ceil(total / CASES_PAGE_SIZE));
	// Clamped for display while a narrower result is on its way.
	const safePage = Math.min(page, pageCount);

	// Fetches only while a case is open; nothing loads for a closed panel.
	const caseDetail = useCaseDetail(
		selected?.nric,
		selected?.accountNo,
		selected?.entity,
	);

	/** Applies a change to one case without refetching — the page and the panel. */
	const patchCase = (id: string, patch: Partial<AssignedCase>) => {
		setShown((current) => ({
			...current,
			cases: current.cases.map((item) =>
				item.id === id ? { ...item, ...patch } : item,
			),
		}));
		setSelected((current) =>
			current && current.id === id ? { ...current, ...patch } : current,
		);
	};

	const isNarrowed = searchTerm !== "" || activeFilterCount(filters, filterColumns) > 0;
	// The whole caseload's size, for "x of y": from the facets, or from the
	// list itself while nothing narrows it.
	const caseload = facets?.total ?? (isNarrowed ? null : total);

	const clearAll = () => {
		setSearch("");
		setSearchTerm("");
		setFilters(EMPTY_FILTERS);
		setPage(1);
	};

	return (
		<div className="flex min-h-0 flex-1 flex-col gap-4">
			{stats ? <LiveStatCards sources={stats} /> : null}

			{newCase ? (
				// New Case's window: what landed today by default, wider on demand.
				<div role="radiogroup" aria-label="Assigned" className="flex w-fit flex-wrap rounded-lg border p-0.5 text-xs">
					{NEW_CASE_RANGES.map((option) => (
						<button
							key={option.key}
							type="button"
							role="radio"
							aria-checked={range === option.key}
							onClick={() => {
								setRange(option.key);
								setPage(1);
							}}
							className={cn(
								"rounded-md px-3 py-1.5 font-medium transition-colors",
								range === option.key
									? "bg-muted text-foreground"
									: "text-muted-foreground hover:text-foreground",
							)}
						>
							{option.label}
						</button>
					))}
				</div>
			) : null}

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
					rows={NO_ROWS}
					// Every value in the caseload, from the backend — the rows in hand
					// are only one page.
					options={options}
				/>
				<span className="text-xs text-muted-foreground tabular-nums">
					{isNarrowed && caseload !== null
						? `${total.toLocaleString()} of ${caseload.toLocaleString()} cases`
						: `${total.toLocaleString()} cases`}
				</span>
				{failed ? (
					<span className="text-xs text-destructive">
						Couldn&apos;t load this page.{" "}
						<button
							type="button"
							className="underline underline-offset-2"
							onClick={() => {
								setFailedKey(null);
								setAttempt((n) => n + 1);
							}}
						>
							Try again
						</button>
					</span>
				) : null}
				<ManageFields
					className="ml-auto"
					columns={columns}
					hidden={hidden}
					onChange={setHidden}
					onReset={resetColumns}
				/>
			</div>

			{/* Dimmed, not cleared, while the next page loads. */}
			<div
				className={cn(
					"flex min-h-0 flex-1 flex-col transition-opacity",
					loading && "pointer-events-none opacity-60",
				)}
				aria-busy={loading}
			>
				<HomeTempTable
					cases={shown.cases}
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
					columns={columns}
					storageKey={storageKey}
					selectedId={selected?.id ?? null}
					onSelect={(row) => setSelected(row)}
					empty={
						firstPage === null && shown.cases.length === 0 && !isNarrowed ? (
							<EmptyState
								variant="boxed"
								message="Could not load accounts. Check your connection and refresh to try again."
							/>
						) : isNarrowed ? (
							<EmptyState
								variant="boxed"
								message="No accounts match the current search and filters."
								action={
									<Button size="sm" variant="outline" onClick={clearAll}>
										Clear all
									</Button>
								}
							/>
						) : newCase && days !== null ? (
							<EmptyState
								variant="boxed"
								message="No cases were assigned in this period."
								action={
									<Button
										size="sm"
										variant="outline"
										onClick={() => {
											setRange("all");
											setPage(1);
										}}
									>
										Show all time
									</Button>
								}
							/>
						) : (
							<EmptyState variant="boxed" message="No accounts assigned to you." />
						)
					}
				/>
			</div>

			{/* The case opens beside the list rather than replacing it, so working
			    down the caseload never loses the officer's place. */}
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
									numberRemarks={selected.numberRemarks}
									onNumbersChange={(mobileNumbers, numberRemarks) =>
										patchCase(selected.id, { mobileNumbers, numberRemarks })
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
