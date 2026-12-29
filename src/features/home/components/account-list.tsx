"use client";

import {
	AlertCircle,
	ChevronLeft,
	ChevronRight,
	Search,
} from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { DataFilter } from "@/components/ui/data-filter";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import {
	activeFilterCount,
	type FilterColumn,
	type FilterState,
} from "@/hooks/use-data-filter";
import {
	formatRM,
	initials,
	remarkLabel,
	type AssignedCase,
} from "@/features/home/data";

/** Nothing to draw options from: the panel takes them from the facets. */
const NO_ROWS: AssignedCase[] = [];

type AccountListProps = {
	/** The current page's rows, not the whole set. */
	cases: AssignedCase[];
	/** True when the fetch failed — distinct from "no cases assigned". */
	hasError?: boolean;
	selectedId: string;
	onSelect: (id: string) => void;
	/** 1-based. */
	page: number;
	pageCount: number;
	onPageChange: (page: number) => void;
	/** Searches every assigned case on the server, not just the page in view. */
	search: string;
	onSearchChange: (search: string) => void;
	/** Field filters — sent to the backend by the parent, which pages the list. */
	filters: FilterState;
	onFiltersChange: (filters: FilterState) => void;
	/**
	 * Each filter's options, from list-of-cases/facets — the rows in hand are
	 * one page, so they can't supply values from the rest of the caseload.
	 */
	filterOptions: Record<string, string[]>;
	/** The filter columns in force — the parent's, so panel and filtering agree. */
	filterColumns: FilterColumn<AssignedCase>[];
};

export function AccountList({
	cases,
	hasError,
	selectedId,
	onSelect,
	page,
	pageCount,
	onPageChange,
	search,
	onSearchChange,
	filters,
	onFiltersChange,
	filterOptions,
	filterColumns,
}: AccountListProps) {
	return (
		<Card className="flex h-full flex-col gap-0 overflow-hidden py-0">
			<CardHeader className="flex flex-row items-center gap-2 border-b py-3">
				{/* Searches every assigned case, not just the page in view: the search
				    runs on the backend, so a match on page 40 still surfaces.

				    The input takes whatever width the filter button leaves; min-w-0
				    lets it shrink in a narrow window rather than push the button out. */}
				<div className="relative min-w-0 flex-1">
					<Search className="absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
					<Input
						className="h-8 pl-8"
						placeholder="Search…"
						value={search}
						onChange={(event) => onSearchChange(event.target.value)}
					/>
				</div>
				{/* Single column: this list sits in a narrow sidebar, where the
				    two-column grid the wide tables use would not fit. */}
				<DataFilter
					columns={filterColumns}
					filters={filters}
					onChange={onFiltersChange}
					rows={NO_ROWS}
					options={filterOptions}
					columnCount={1}
					className="shrink-0"
				/>
			</CardHeader>

			{/* min-h-0 lets this flex child shrink below its content height; without
			    it the list grows to fit all rows and never scrolls. */}
			<ScrollArea className="min-h-0 flex-1">
				<CardContent className="flex flex-col gap-2 p-2">
					{hasError ? (
						<div className="flex flex-col items-center gap-1 px-4 py-10 text-center">
							<AlertCircle className="size-5 text-destructive" />
							<p className="text-sm font-medium">Could not load accounts</p>
							<p className="text-xs text-muted-foreground">
								Check your connection and refresh to try again.
							</p>
						</div>
					) : cases.length === 0 ? (
						// An over-narrow filter is a dead end unless the user is told the
						// filter — not the caseload — is what emptied the list.
						activeFilterCount(filters, filterColumns) > 0 ? (
							<div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
								<p className="text-sm text-muted-foreground">
									No accounts match the current filters.
								</p>
								<Button
									size="sm"
									variant="outline"
									onClick={() => onFiltersChange({})}
								>
									Clear filters
								</Button>
							</div>
						) : (
							<p className="px-4 py-10 text-center text-sm text-muted-foreground">
								No accounts assigned to you.
							</p>
						)
					) : null}
					{cases.map((item) => {
						const selected = item.id === selectedId;
						return (
							<button
								key={item.id}
								type="button"
								onClick={() => onSelect(item.id)}
								className={cn(
									"flex w-full items-start gap-3 rounded-lg border p-3 text-left transition-colors",
									selected
										? "border-primary/40 bg-muted"
										: "border-transparent hover:bg-muted/60"
								)}
							>
								<Avatar className="size-9">
									<AvatarFallback className="bg-blue-500/10 text-xs font-semibold text-blue-600 dark:text-blue-400">
										{initials(item.name)}
									</AvatarFallback>
								</Avatar>
								<div className="min-w-0 flex-1">
									<div className="flex items-start justify-between gap-2">
										<p className="truncate text-sm font-medium">{item.name}</p>
										{/* Destructive: an outstanding balance is the thing the
										    officer is chasing. */}
										{item.outstanding !== null ? (
											<span className="shrink-0 text-sm font-semibold text-destructive tabular-nums">
												{formatRM(item.outstanding)}
											</span>
										) : null}
									</div>
									<div className="mt-0.5 flex items-center justify-between gap-2">
										{/* The BL code beside the account no: Home's list is cards
										    rather than a table, so it rides on this line. */}
										<p className="truncate text-xs text-muted-foreground tabular-nums">
											{item.accountNo}
											{item.blCode ? ` · ${item.blCode}` : null}
										</p>
										{item.outstanding !== null ? (
											<span className="shrink-0 text-xs text-muted-foreground">
												Outstanding
											</span>
										) : null}
									</div>
									<div className="mt-1.5 flex items-center justify-between gap-2">
										<span className="text-xs text-muted-foreground">
											{item.agingMonth}
										</span>
										{/* CALL_REMARKS, not RECENT_CALL_OUTCOME: a case can carry a
										    remark without ever having a call outcome recorded, so the
										    remark is the truer signal of whether it has been worked.
										    Always shown — "never touched" is the state an officer is
										    scanning for, so it earns a chip rather than an empty slot. */}
										<Badge
											variant="secondary"
											className={cn(
												"shrink-0",
												item.remark
													? "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400"
													: "border-border bg-muted text-muted-foreground",
											)}
										>
											{item.remark ? remarkLabel(item.remark) : "Not touch yet"}
										</Badge>
									</div>
								</div>
							</button>
						);
					})}
				</CardContent>
			</ScrollArea>

			{/* Hidden when everything fits on one page, so an empty or short list
			    doesn't carry dead controls. */}
			{pageCount > 1 ? (
				<div className="flex items-center justify-between gap-2 border-t px-3 py-2">
					<span className="text-xs text-muted-foreground tabular-nums">
						Page {page.toLocaleString()} of {pageCount.toLocaleString()}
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
		</Card>
	);
}
