"use client";

import { SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
	Popover,
	PopoverContent,
	PopoverDescription,
	PopoverTitle,
	PopoverTrigger,
} from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import type { ColumnDef } from "@/components/ui/resizable-header";

/** At least one column has to stay on, or the table renders as bare rows. */
const MIN_VISIBLE = 1;

type ManageFieldsProps = {
	/** Every column, in table order — including the hidden ones. */
	columns: ColumnDef[];
	/** Keys currently hidden. */
	hidden: Set<string>;
	/** Called on every toggle with the new hidden set; applied immediately. */
	onChange: (hidden: Iterable<string>) => void;
	/** Clears the saved selection back to "everything visible". */
	onReset: () => void;
	/** Applied to the trigger button, for placement in the toolbar. */
	className?: string;
};

/**
 * Column visibility, applied as each box is ticked — the table updates behind
 * the open popover, so the effect of a choice is seen as it is made.
 *
 * The top row selects or clears every column at once. Clearing keeps the
 * first column so the rows never render bare; pick the ones wanted from there.
 */
export function ManageFields({
	columns,
	hidden,
	onChange,
	onReset,
	className,
}: ManageFieldsProps) {
	const visibleCount = columns.length - hidden.size;
	const allVisible = hidden.size === 0;
	// "Cleared" is as far as clearing can go: only the kept column remains.
	const cleared = visibleCount <= MIN_VISIBLE;

	const toggle = (key: string, checked: boolean) => {
		const next = new Set(hidden);
		if (checked) next.delete(key);
		else next.add(key);
		onChange(next);
	};

	// Show everything, or clear down to the first column.
	const toggleAll = () => {
		if (allVisible) {
			onChange(columns.slice(MIN_VISIBLE).map((column) => column.key));
		} else {
			onChange([]);
		}
	};

	return (
		<Popover>
			<PopoverTrigger
				render={
					<Button size="sm" variant="outline" className={className}>
						<SlidersHorizontal />
						Manage Fields
						{/* Only when something is off — a "0 hidden" chip is noise. */}
						{hidden.size > 0 ? (
							<span className="rounded-full bg-muted px-1.5 text-xs tabular-nums text-muted-foreground">
								{hidden.size}
							</span>
						) : null}
					</Button>
				}
			/>
			<PopoverContent align="end" className="w-64 p-0">
				<div className="px-4 pt-4 pb-3">
					<PopoverTitle>Manage Fields</PopoverTitle>
					<PopoverDescription>Toggle columns on or off</PopoverDescription>
				</div>

				{/* Ticked when every column shows, a dash when some do, empty once
				    cleared — clicking flips between all and cleared. */}
				<div className="border-t p-2">
					<label className="flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 text-sm font-medium hover:bg-accent">
						<Checkbox
							checked={allVisible}
							indeterminate={!allVisible && !cleared}
							onCheckedChange={toggleAll}
						/>
						{allVisible ? "Clear all" : "Select all"}
						<span className="ml-auto text-xs font-normal text-muted-foreground tabular-nums">
							{visibleCount}/{columns.length}
						</span>
					</label>
				</div>

				{/* Capped so the list scrolls instead of running off a short viewport
				    — there are 25 columns and the trigger sits near the top. */}
				<ScrollArea className="max-h-72 overflow-y-auto border-y">
					<ul className="p-2">
						{columns.map((column) => {
							const checked = !hidden.has(column.key);
							// The last column standing can't be turned off.
							const locked = checked && visibleCount <= MIN_VISIBLE;

							return (
								<li key={column.key}>
									<label
										className={cn(
											"flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 text-sm hover:bg-accent",
											locked && "cursor-not-allowed opacity-60",
										)}
									>
										<Checkbox
											checked={checked}
											disabled={locked}
											onCheckedChange={(next) => toggle(column.key, next)}
										/>
										{/* Some columns have no header text (e.g. an
										    open-row arrow); name them by key instead. */}
										{column.label ||
											column.key.charAt(0).toUpperCase() + column.key.slice(1)}
									</label>
								</li>
							);
						})}
					</ul>
				</ScrollArea>

				<div className="flex justify-end p-3">
					<Button
						size="sm"
						variant="ghost"
						className="text-muted-foreground"
						disabled={allVisible}
						onClick={onReset}
					>
						Reset to default
					</Button>
				</div>
			</PopoverContent>
		</Popover>
	);
}
