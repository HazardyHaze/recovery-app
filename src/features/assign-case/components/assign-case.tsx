"use client";

import { useState } from "react";
import { useSession } from "next-auth/react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
	getAssignCases,
	getPreviousMonthsCases,
} from "@/features/assign-case/api";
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
	 * The Unassigned Case tab: reads assign-case/previous-months — earlier
	 * months' cases never classified — instead of the latest month's list.
	 * The backend does all the filtering, so the rows are shown as they come.
	 */
	unassignedOnly?: boolean;
};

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
			// Each tab refetches from its own list, as its page server-rendered.
			const fetchCases = unassignedOnly ? getPreviousMonthsCases : getAssignCases;
			setRows(await fetchCases(next, session?.accessToken));
		} catch (error) {
			console.error("Could not load cases for entity", next, error);
			setRows(null);
		} finally {
			setLoading(false);
		}
	};

	// Both lists arrive already filtered by the backend.
	const all = rows ?? [];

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
	// rearranging the 50 rows in view.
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
	// Matched the way the update addresses it — entity and D_NO — and each
	// row keeps its own ROW_ID, which the table keys rows on.
	const handleSaved = (updated: AssignCaseRow) => {
		setRows((current) =>
			(current ?? []).map((row) =>
				row.entity === updated.entity && row.accountNo === updated.accountNo
					? { ...updated, rowId: row.rowId }
					: row,
			),
		);
	};

	return (
		<div className="flex min-h-0 flex-1 flex-col gap-4">
			<Card className="flex min-h-0 flex-1 flex-col gap-0 py-0">
				<CardHeader className="flex flex-row items-center justify-between gap-2 border-b py-3">
					<h2 className="text-sm font-semibold">
						{unassignedOnly ? "Previous Cases" : "Assign Case"}{" "}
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
							matchingRows={ordered}
							exportName={unassignedOnly ? "Previous Cases" : "Assign Case"}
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
