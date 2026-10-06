"use client";

import { useState } from "react";
import { useSession } from "next-auth/react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { getAssignCases } from "@/features/assign-case/api";
import {
	ASSIGN_CASE_PAGE_SIZE,
	DEFAULT_ENTITY,
	type AssignCase as AssignCaseRow,
	type AssignCaseOptions,
	type Entity,
} from "@/features/assign-case/data";
import {
	AssignCaseTable,
	COLUMNS,
} from "@/features/assign-case/components/assign-case-table";
import {
	nextSort,
	sortRows,
	type SortState,
} from "@/components/ui/resizable-header";
import { FILTERABLE_COLUMNS } from "@/features/assign-case/filters";
import {
	applyFilters,
	EMPTY_FILTERS,
	type FilterState,
} from "@/hooks/use-data-filter";

type AssignCaseProps = {
	/** Cases for DEFAULT_ENTITY, fetched by the page; null when the call failed. */
	cases: AssignCaseRow[] | null;
	/** Dropdown options for the editable cells. */
	options: AssignCaseOptions;
	/** Why the server-side fetch failed, shown inline rather than only logged. */
	loadError?: string | null;
	/**
	 * The Unassigned Case tab: only cases with no collector, no reason and no
	 * account type. A row that gains any of them on save drops out of the list,
	 * so the page works as a queue that empties as cases are assigned.
	 */
	unassignedOnly?: boolean;
};

/** No collector, reason or account type yet — the Unassigned Case queue. */
function isUnassigned(row: AssignCaseRow): boolean {
	return !row.officerId.trim() && !row.reason && !row.acctType;
}

export function AssignCase({
	cases,
	options,
	loadError,
	unassignedOnly = false,
}: AssignCaseProps) {
	const { data: session } = useSession();
	const [entity, setEntity] = useState<Entity>(DEFAULT_ENTITY);
	const [rows, setRows] = useState<AssignCaseRow[] | null>(cases);
	const [loading, setLoading] = useState(false);
	const [page, setPage] = useState(1);
	const [search, setSearch] = useState("");
	const [filters, setFilters] = useState<FilterState>(EMPTY_FILTERS);
	// Null means the order the backend sent, which no sort can reproduce.
	const [sort, setSort] = useState<SortState>(null);

	// The page server-renders DEFAULT_ENTITY only; switching refetches here
	// rather than navigating, so the table keeps its search and scroll position.
	const handleEntityChange = async (next: Entity) => {
		setEntity(next);
		setPage(1);
		// Rules name values from the old entity's rows (a collector, a state) that
		// may not exist in the new one, which would land the user on an empty
		// table for reasons the panel no longer shows.
		setFilters(EMPTY_FILTERS);
		setLoading(true);
		try {
			setRows(await getAssignCases(next, session?.accessToken));
		} catch (error) {
			console.error("Could not load cases for entity", next, error);
			setRows(null);
		} finally {
			setLoading(false);
		}
	};

	// assign-case/list already holds only cases with no reason and no account
	// type; the Unassigned tab narrows that to those with no collector either.
	const all = unassignedOnly ? (rows ?? []).filter(isUnassigned) : (rows ?? []);

	// Filtered client-side: the endpoint takes no search parameter, and the
	// whole entity is already in memory.
	const term = search.trim().toLowerCase();
	const searched = term
		? all.filter(
				(row) =>
					row.name.toLowerCase().includes(term) ||
					row.accountNo.toLowerCase().includes(term) ||
					row.nric.toLowerCase().includes(term),
			)
		: all;

	// Column filters narrow further — search and filters compose rather than
	// override, so a term inside a filtered set behaves as expected.
	const filtered = applyFilters(searched, filters, FILTERABLE_COLUMNS);

	// Ordered before paging, so a sort spans the whole filtered set rather than
	// rearranging the 25 rows in view.
	const ordered = sortRows(filtered, COLUMNS, sort);

	const total = ordered.length;
	const pageCount = Math.max(1, Math.ceil(total / ASSIGN_CASE_PAGE_SIZE));
	// Clamped: deleting the search term can leave `page` past the last page.
	const safePage = Math.min(page, pageCount);
	const pageCases = ordered.slice(
		(safePage - 1) * ASSIGN_CASE_PAGE_SIZE,
		safePage * ASSIGN_CASE_PAGE_SIZE,
	);

	// Patch the edited row in place rather than refetching the entity — the
	// update returns the saved case, so a round trip would add nothing.
	const handleSaved = (updated: AssignCaseRow) => {
		setRows((current) =>
			(current ?? []).map((row) =>
				row.rowId === updated.rowId ? updated : row,
			),
		);
	};

	return (
		<div className="flex min-h-0 flex-1 flex-col gap-4">
			<Card className="flex min-h-0 flex-1 flex-col gap-0 py-0">
				<CardHeader className="flex flex-row items-center justify-between gap-2 border-b py-3">
					<h2 className="text-sm font-semibold">
						{unassignedOnly ? "Unassigned Case" : "Assign Case"}{" "}
						<span className="text-muted-foreground tabular-nums">
							({total.toLocaleString()})
						</span>
					</h2>
				</CardHeader>

				<CardContent className="flex min-h-0 flex-1 flex-col gap-3 p-4">
					{loadError ? (
						<p className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
							{loadError}
						</p>
					) : null}
					{loading ? (
						<p className="py-10 text-center text-sm text-muted-foreground">
							Loading {entity} cases…
						</p>
					) : (
						<AssignCaseTable
							cases={pageCases}
							total={total}
							page={safePage}
							pageCount={pageCount}
							onPageChange={setPage}
							search={search}
							onSearchChange={(next) => {
								setSearch(next);
								setPage(1);
							}}
							entity={entity}
							onEntityChange={handleEntityChange}
							options={options}
							onSaved={handleSaved}
							hasError={rows === null}
							filters={filters}
							onFiltersChange={(next) => {
								setFilters(next);
								setPage(1);
							}}
							// Unfiltered, so the panel's value dropdowns keep offering every
							// value in the entity rather than narrowing as rules are added.
							allRows={all}
							sort={sort}
							onSortChange={(key) => {
								setSort((current) => nextSort(current, key));
								// The row that was on this page is somewhere else under a
								// different order.
								setPage(1);
							}}
						/>
					)}
				</CardContent>
			</Card>
		</div>
	);
}
