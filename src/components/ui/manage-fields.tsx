"use client";

import { useState } from "react";
import { SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
	Popover,
	PopoverClose,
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
	onApply: (hidden: Iterable<string>) => void;
	/** Clears the saved selection back to "everything visible". */
	onReset: () => void;
	/** Applied to the trigger button, for placement in the toolbar. */
	className?: string;
};

/**
 * Column visibility, staged behind an Apply button.
 *
 * Toggling writes to local state rather than the table: at 25 columns a user
 * turning off a dozen fields would otherwise trigger a dozen relayouts of a
 * wide table, each one shifting the rows under their pointer.
 */
export function ManageFields({
	columns,
	hidden,
	onApply,
	onReset,
	className,
}: ManageFieldsProps) {
	const [open, setOpen] = useState(false);
	const [draft, setDraft] = useState(hidden);

	// Seeded as the popover opens rather than in an effect: a discarded edit
	// (closing without applying) must start over from what is actually saved.
	const handleOpenChange = (next: boolean) => {
		if (next) setDraft(hidden);
		setOpen(next);
	};

	const visibleCount = columns.length - draft.size;

	const toggle = (key: string, checked: boolean) => {
		const next = new Set(draft);
		if (checked) next.delete(key);
		else next.add(key);
		setDraft(next);
	};

	const hiddenCount = hidden.size;

	return (
		<Popover open={open} onOpenChange={handleOpenChange}>
			<PopoverTrigger
				render={
					<Button size="sm" variant="outline" className={className}>
						<SlidersHorizontal />
						Manage Fields
						{/* Only when something is off — a "0 hidden" chip is noise. */}
						{hiddenCount > 0 ? (
							<span className="rounded-full bg-muted px-1.5 text-xs tabular-nums text-muted-foreground">
								{hiddenCount}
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

				{/* Capped so the list scrolls instead of running off a short viewport
				    — there are 25 columns and the trigger sits near the top. */}
				<ScrollArea className="max-h-72 overflow-y-auto border-y">
					<ul className="p-2">
						{columns.map((column) => {
							const checked = !draft.has(column.key);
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
										{column.label}
									</label>
								</li>
							);
						})}
					</ul>
				</ScrollArea>

				<div className="flex items-center justify-between gap-2 p-3">
					<Button
						size="sm"
						variant="ghost"
						className="text-muted-foreground"
						onClick={() => {
							onReset();
							setOpen(false);
						}}
					>
						Reset
					</Button>
					<PopoverClose
						render={
							<Button size="sm" onClick={() => onApply(draft)}>
								Apply
							</Button>
						}
					/>
				</div>
			</PopoverContent>
		</Popover>
	);
}
