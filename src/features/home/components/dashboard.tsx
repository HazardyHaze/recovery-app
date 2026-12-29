"use client";

import { useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import { AccountList } from "@/features/home/components/account-list";
import { AccountDetail } from "@/features/home/components/account-detail";
import { LiveStatCards } from "@/features/home/components/live-stat-cards";
import { getCaseFacets, getCasePage } from "@/features/home/api";
import {
	CASES_PAGE_SIZE,
	casePageRequest,
	type AssignedCase,
	type CaseClassificationOptions,
	type CaseFacets,
	type CasePage,
	type CasePageRequest,
} from "@/features/home/data";
import { useCaseDetail } from "@/features/home/use-case-detail";
import type { HomeStatSources } from "@/features/home/stat-overrides";
import {
	facetOptions,
	pagedFilterColumns,
	toPageFilters,
} from "@/features/home/filters";
import { EMPTY_FILTERS, type FilterState } from "@/hooks/use-data-filter";

/** How long typing in the search box settles before it searches. */
const SEARCH_DELAY_MS = 300;

/** Identifies a request, so a response can be matched to what's on screen. */
const keyOf = (request: CasePageRequest) => JSON.stringify(request);

type DashboardProps = {
	/**
	 * The card figures — assigned, outstanding, total paid and promises — still
	 * loading; each card fills in on its own, so the list never waits for them.
	 */
	stats: HomeStatSources;
	/** The request the server already answered, so it isn't fetched again. */
	firstRequest: CasePageRequest;
	/** That first page, or null when the call failed. */
	firstPage: CasePage | null;
	/** Values the classification chips offer; empty lists leave them read-only. */
	classificationOptions?: CaseClassificationOptions;
};

/**
 * Home: the caseload as a list beside the selected case's detail.
 *
 * The list is paged on the backend (list-of-cases/page), like Home (Temporary)
 * and New Case: only the page on screen is downloaded, and search and filters
 * run there too, instead of fetching all ~3,500 cases (~3 MB) up front. The
 * filter panel's options come from list-of-cases/facets, fetched once.
 */
export function Dashboard({
	stats,
	firstRequest,
	firstPage,
	classificationOptions,
}: DashboardProps) {
	const { data: session } = useSession();
	const accessToken = session?.accessToken;

	const [selectedId, setSelectedId] = useState("");
	const [page, setPage] = useState(1);
	const [search, setSearch] = useState("");
	// What is actually searched for — the box, once typing settles.
	const [searchTerm, setSearchTerm] = useState("");
	const [filters, setFilters] = useState<FilterState>(EMPTY_FILTERS);
	const [facets, setFacets] = useState<CaseFacets | null>(null);

	// The page on screen and the request it answers. While a newer request is
	// out, this one stays up rather than blanking the list.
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

	// Officer joins the set only when the caseload spans several collectors —
	// i.e. for admins. Passed to the list too, so panel and filtering agree.
	const filterColumns = useMemo(() => pagedFilterColumns(facets), [facets]);
	const options = useMemo(() => facetOptions(facets), [facets]);

	const request = useMemo<CasePageRequest>(
		() =>
			casePageRequest({
				page,
				search: searchTerm,
				filters: toPageFilters(filters, facets),
			}),
		[page, searchTerm, filters, facets],
	);
	const requestKey = keyOf(request);

	// Fetches the requested page unless it's already on screen. A newer request
	// cancels this one, so a slow answer can never replace a later one.
	useEffect(() => {
		if (!accessToken || requestKey === shown.key) return;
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
	}, [accessToken, request, requestKey, shown.key]);

	const loading = requestKey !== shown.key && failedKey !== requestKey;

	/** Applies a change to one case without refetching the page. */
	const patchCase = (id: string, patch: Partial<AssignedCase>) => {
		setShown((current) => ({
			...current,
			cases: current.cases.map((item) =>
				item.id === id ? { ...item, ...patch } : item,
			),
		}));
	};

	const pageCases = shown.cases;
	const pageCount = Math.max(1, Math.ceil(shown.total / CASES_PAGE_SIZE));
	// Clamped for display while a narrower result is on its way.
	const safePage = Math.min(page, pageCount);

	// Resolved within the page, so paging moves the detail pane to that page's
	// first case rather than holding the selection from a page no longer shown.
	const selectedCase =
		pageCases.find((item) => item.id === selectedId) ?? pageCases[0];

	const {
		detail,
		applications,
		sections,
		loanOverview,
		customerInfo,
		settlement,
		figures,
		figuresLoading,
		isLoading,
	} =
		useCaseDetail(
			selectedCase?.nric,
			selectedCase?.accountNo,
			selectedCase?.entity,
		);

	return (
		// The shell bounds its content area to the viewport, so flex-1 here
		// resolves to the space the stat cards leave behind.
		<div className="flex min-h-0 flex-1 flex-col gap-4">
			{/* Shared with Home (Temporary), so the cards read the same on both. */}
			<LiveStatCards sources={stats} />
			{/* The grid takes the height the stat cards leave behind; both columns
			    then stretch to match it. */}
			<div className="grid min-h-0 flex-1 grid-cols-1 gap-4 lg:grid-cols-4">
				<div
					className="min-h-125 transition-opacity lg:col-span-1 lg:min-h-0 aria-busy:opacity-60"
					aria-busy={loading}
				>
					<AccountList
						cases={pageCases}
						hasError={failedKey === requestKey}
						selectedId={selectedCase?.id ?? ""}
						onSelect={setSelectedId}
						page={safePage}
						pageCount={pageCount}
						onPageChange={(next) => {
							setPage(next);
							// The previous page's selection is gone; fall back to the new
							// page's first row.
							setSelectedId("");
						}}
						search={search}
						onSearchChange={(next) => {
							setSearch(next);
							// A narrower match can have fewer pages than the current one.
							setPage(1);
						}}
						filters={filters}
						onFiltersChange={(next) => {
							setFilters(next);
							setPage(1);
							// The selected case may not survive the new filter; fall back
							// to the first row still showing.
							setSelectedId("");
						}}
						// Every value in the caseload, from the backend — the rows in
						// hand are only one page.
						filterOptions={options}
						filterColumns={filterColumns}
					/>
				</div>
				<div className="min-h-125 lg:col-span-3 lg:min-h-0 lg:overflow-auto">
					<AccountDetail
						detail={detail}
						applications={applications}
						sections={sections}
						loanOverview={loanOverview}
						customerInfo={customerInfo}
						settlement={settlement}
						figures={figures}
						figuresLoading={figuresLoading}
						isLoading={isLoading}
						hasSelection={Boolean(selectedCase)}
						rowId={selectedCase?.rowId}
						reason={selectedCase?.reason}
						acctType={selectedCase?.acctType}
						classificationOptions={classificationOptions}
						// Patched in place rather than refetched, like the other writes
						// on this pane.
						onClassificationChange={(patch) => {
							if (selectedCase?.id) patchCase(selectedCase.id, patch);
						}}
						mobileNumbers={selectedCase?.mobileNumbers}
						numberRemarks={selectedCase?.numberRemarks}
						// Patched in place rather than refetched: there is no endpoint to
						// re-read a single case, and reloading would lose the scroll.
						onNumbersChange={(mobileNumbers, numberRemarks) => {
							if (selectedCase?.id) {
								patchCase(selectedCase.id, { mobileNumbers, numberRemarks });
							}
						}}
						onRemarkChange={(remark) => {
							if (selectedCase?.id) patchCase(selectedCase.id, { remark });
						}}
					/>
				</div>
			</div>
		</div>
	);
}
