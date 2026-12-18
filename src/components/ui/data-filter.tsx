"use client";

import { ListFilter } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
	Popover,
	PopoverContent,
	PopoverTitle,
	PopoverTrigger,
} from "@/components/ui/popover";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import {
	ALL,
	activeFilterCount,
	optionsFor,
	type FilterColumn,
	type FilterState,
} from "@/hooks/use-data-filter";

type DataFilterProps<T> = {
	/** The columns offered, in display order. */
	columns: FilterColumn<T>[];
	filters: FilterState;
	onChange: (filters: FilterState) => void;
	/**
	 * The rows the options are drawn from — the full set, not the current page,
	 * so every value present is offered.
	 */
	rows: T[];
	/**
	 * Each column's options, by column key, in place of drawing them from
	 * `rows` — for a list paged on the server, where the rows in hand are one
	 * page. A column without an entry falls back to `rows`.
	 */
	options?: Record<string, string[]>;
	/** Trigger label. */
	label?: string;
	/** Dropdowns per row; 1 suits a narrow sidebar, 2 a full-width table. */
	columnCount?: 1 | 2;
	/** Applied to the trigger button, for placement in a toolbar. */
	className?: string;
};

/**
 * One dropdown per column, each defaulting to "All".
 *
 * Selections across columns AND together. Applies on selection rather than
 * behind an Apply button: a single select is one decision, and seeing the rows
 * narrow immediately is the point.
 *
 * Domain-agnostic — the caller supplies columns and rows:
 *
 * ```tsx
 * const COLUMNS: FilterColumn<Account>[] = [
 *   { key: "status", label: "Status", accessor: (a) => a.status },
 * ];
 * const { filters, setFilters, filtered } = useDataFilter(accounts, COLUMNS);
 *
 * <DataFilter columns={COLUMNS} filters={filters} onChange={setFilters} rows={accounts} />
 * ```
 */
export function DataFilter<T>({
	columns,
	filters,
	onChange,
	rows,
	options: optionsByKey,
	label = "Filter",
	columnCount = 2,
	className,
}: DataFilterProps<T>) {
	const count = activeFilterCount(filters, columns);

	const select = (key: string, value: string) => {
		const next = { ...filters };
		// Dropped rather than stored as ALL, so the state holds only real filters
		// and the count is a plain key tally.
		if (value === ALL) delete next[key];
		else next[key] = value;
		onChange(next);
	};

	return (
		<Popover>
			<PopoverTrigger
				render={
					<Button size="sm" variant="outline" className={className}>
						<ListFilter />
						{label}
						{count > 0 ? (
							<span className="rounded-full bg-primary px-1.5 text-xs tabular-nums text-primary-foreground">
								{count}
							</span>
						) : null}
					</Button>
				}
			/>
			<PopoverContent
				align="end"
				className={cn("p-0", columnCount === 2 ? "w-[34rem]" : "w-72")}
			>
				<div className="flex items-center gap-3 px-4 pt-4 pb-3">
					<PopoverTitle className="tracking-wide uppercase">
						Filters
					</PopoverTitle>
					<Button
						size="xs"
						variant="link"
						className="h-auto p-0"
						disabled={count === 0}
						onClick={() => onChange({})}
					>
						Clear all
					</Button>
				</div>

				<ScrollArea className="max-h-[26rem] overflow-y-auto border-t">
					<div
						className={cn(
							"grid gap-x-6 gap-y-4 p-4",
							columnCount === 2 ? "grid-cols-2" : "grid-cols-1",
						)}
					>
						{columns.map((column) => {
							const options = optionsByKey?.[column.key] ?? optionsFor(rows, column);
							const value = filters[column.key] ?? ALL;
							const active = value !== ALL;

							return (
								<div key={column.key} className="flex flex-col gap-1.5">
									{/* The label turns accent when set, so an active filter is
									    findable in a grid of otherwise identical "All"s. */}
									<span
										className={
											active
												? "text-xs font-medium text-primary"
												: "text-xs text-muted-foreground"
										}
									>
										{column.label}
									</span>
									<Select
										value={value}
										onValueChange={(next) =>
											select(column.key, (next as string) ?? ALL)
										}
										// A column whose rows all carry nothing has only "All" to
										// offer; leaving it enabled would be a dead control.
										disabled={options.length === 0}
									>
										<SelectTrigger size="sm" className="w-full">
											<SelectValue>
												{(current: string) =>
													current === ALL ? "All" : current
												}
											</SelectValue>
										</SelectTrigger>
										<SelectContent>
											<SelectItem value={ALL}>All</SelectItem>
											{options.map((option) => (
												<SelectItem key={option} value={option}>
													{option}
												</SelectItem>
											))}
										</SelectContent>
									</Select>
								</div>
							);
						})}
					</div>
				</ScrollArea>
			</PopoverContent>
		</Popover>
	);
}
