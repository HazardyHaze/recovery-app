"use client";

import { useMemo, useState } from "react";
import { AccountList } from "@/features/home/components/account-list";
import { AccountDetail } from "@/features/home/components/account-detail";
import { LiveStatCards } from "@/features/home/components/live-stat-cards";
import {
	CASES_PAGE_SIZE,
	type AssignedCase,
	type CaseClassificationOptions,
} from "@/features/home/data";
import { useCaseDetail } from "@/features/home/use-case-detail";
import type { HomeStatSources } from "@/features/home/stat-overrides";
import { accountFilterColumns } from "@/features/home/filters";
import {
	applyFilters,
	EMPTY_FILTERS,
	type FilterState,
} from "@/hooks/use-data-filter";

type DashboardProps = {
	/**
	 * The card figures — assigned, outstanding, total paid and promises — still
	 * loading; each card fills in on its own, so the list never waits for them.
	 */
	stats: HomeStatSources;
	/** Every assigned case, or null when the call failed. */
	cases: AssignedCase[] | null;
	/** Values the classification chips offer; empty lists leave them read-only. */
	classificationOptions?: CaseClassificationOptions;
};

export function Dashboard({
	stats,
	cases,
	classificationOptions,
}: DashboardProps) {
	const [selectedId, setSelectedId] = useState("");
	const [page, setPage] = useState(1);
	const [search, setSearch] = useState("");
	const [filters, setFilters] = useState<FilterState>(EMPTY_FILTERS);
	// Seeded from the server-rendered list, then patched in place when a write
	// changes a row — there is no endpoint to re-read a single case.
	const [rows, setRows] = useState<AssignedCase[] | null>(cases);

	/** Applies a change to one case without refetching the list. */
	const patchCase = (id: string, patch: Partial<AssignedCase>) => {
		setRows((current) =>
			(current ?? []).map((item) =>
				item.id === id ? { ...item, ...patch } : item,
			),
		);
	};

	// The whole set is in memory, so the search spans every case rather than
	// just the page in view.
	const term = search.trim().toLowerCase();
	const searched = (rows ?? []).filter(
		(item) =>
			!term ||
			item.name.toLowerCase().includes(term) ||
			item.accountNo.toLowerCase().includes(term) ||
			item.nric.toLowerCase().includes(term),
	);

	// Field filters narrow further — search and filters compose rather than
	// override, so a term inside a filtered set behaves as expected.
	// Officer joins the set only when the cases span several collectors —
	// i.e. for admins. Passed to the list too, so panel and filtering agree.
	const filterColumns = useMemo(() => accountFilterColumns(rows ?? []), [rows]);
	const matches = applyFilters(searched, filters, filterColumns);

	const total = matches.length;
	const pageCount = Math.max(1, Math.ceil(total / CASES_PAGE_SIZE));
	// Clamped: narrowing the search can leave `page` past the last page.
	const safePage = Math.min(page, pageCount);
	const pageCases = matches.slice(
		(safePage - 1) * CASES_PAGE_SIZE,
		safePage * CASES_PAGE_SIZE,
	);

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
				<div className="min-h-125 lg:col-span-1 lg:min-h-0">
					<AccountList
						cases={pageCases}
						hasError={rows === null}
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
						// Unfiltered, so the dropdowns keep offering every value in the
						// caseload rather than narrowing as filters are added.
						allCases={rows ?? []}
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
