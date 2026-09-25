"use client";

import { Check, ChevronDown } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

/** Which field the chip edits — also picks its colour. */
export type ClassificationField = "reason" | "acctType";

/**
 * Colour is fixed per field, not per value: it says which of the two chips you
 * are reading, which matters because either can be unset.
 */
const TONES: Record<ClassificationField, string> = {
	reason:
		"border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400",
	acctType:
		"border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-400",
};

/** Shown when the field is unset, so the chip is still there to click. */
const UNSET_LABEL: Record<ClassificationField, string> = {
	reason: "Set reason",
	acctType: "Set type",
};

type ClassificationChipProps = {
	field: ClassificationField;
	/** What the chip shows — the pending pick if there is one, else the saved value. */
	value: string | null;
	options: string[];
	/** True when `value` differs from what is stored, so it reads as unsaved. */
	dirty?: boolean;
	disabled?: boolean;
	/** Editing is disabled entirely — no row to write to, or no options. */
	readOnly?: boolean;
	onSelect: (value: string) => void;
};

/**
 * One of the two classification chips beside the customer name.
 *
 * Picking a value only stages it — the parent holds the pending change and
 * posts it when the officer presses Save, so a mis-click costs nothing.
 */
export function ClassificationChip({
	field,
	value,
	options,
	dirty,
	disabled,
	readOnly,
	onSelect,
}: ClassificationChipProps) {
	const badge = (
		<Badge
			variant="secondary"
			className={cn(
				value ? TONES[field] : "border-border bg-muted text-muted-foreground",
				!readOnly && "cursor-pointer gap-1 hover:brightness-110",
				// A ring rather than a different colour: the field's own tone still
				// has to read, so "unsaved" is carried by an outline instead.
				dirty && "ring-2 ring-(--sidebar-accent) ring-offset-1 ring-offset-background",
				disabled && "pointer-events-none opacity-60",
			)}
		>
			{value ?? UNSET_LABEL[field]}
			{!readOnly ? <ChevronDown className="size-3 opacity-60" /> : null}
		</Badge>
	);

	// Nothing to pick from, or no row to save against — an existing value still
	// renders, an unset one has nothing to show.
	if (readOnly) return value ? badge : null;

	return (
		<DropdownMenu>
			<DropdownMenuTrigger render={badge} nativeButton={false} />
			<DropdownMenuContent align="start" className="max-h-72 overflow-y-auto">
				{options.map((option) => (
					<DropdownMenuItem key={option} onClick={() => onSelect(option)}>
						<span className="flex-1">{option}</span>
						{option === value ? <Check className="size-3.5" /> : null}
					</DropdownMenuItem>
				))}
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
