"use client";

import { CalendarDays } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
	Popover,
	PopoverContent,
	PopoverTitle,
	PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import {
	ALL_DATES,
	dateFilterBounds,
	dateFilterLabel,
	type CallDateFilter,
} from "@/features/analytics/data";

const MODES: { mode: Exclude<CallDateFilter["mode"], "all">; label: string }[] = [
	{ mode: "day", label: "Day" },
	{ mode: "range", label: "Range" },
	{ mode: "month", label: "Month" },
];

/** A fresh, empty filter of the chosen mode. */
function emptyOf(mode: CallDateFilter["mode"]): CallDateFilter {
	switch (mode) {
		case "day":
			return { mode, day: "" };
		case "range":
			return { mode, from: "", to: "" };
		case "month":
			return { mode, month: "" };
		default:
			return ALL_DATES;
	}
}

type CallDateFilterProps = {
	value: CallDateFilter;
	onChange: (value: CallDateFilter) => void;
};

/**
 * The call log's date filter: one day (e.g. 11/11/2026), a range of days
 * (01/11/2026 – 12/11/2026), or a whole month — any date or month back in time,
 * not only those already on screen. Applies as soon as a date is picked.
 */
export function CallDateFilterButton({ value, onChange }: CallDateFilterProps) {
	const active = dateFilterBounds(value) !== null;
	const mode = value.mode === "all" ? "day" : value.mode;
	const shown = value.mode === "all" ? emptyOf("day") : value;

	return (
		<Popover>
			<PopoverTrigger
				render={
					<Button
						size="sm"
						variant="outline"
						className={cn(active && "border-(--sidebar-accent) dark:border-blue-500")}
					>
						<CalendarDays />
						{active ? dateFilterLabel(value) : "Date"}
					</Button>
				}
			/>
			<PopoverContent align="start" className="w-80 p-0">
				<div className="flex items-center justify-between gap-2 border-b px-4 py-3">
					<PopoverTitle className="tracking-wide uppercase">Date</PopoverTitle>
					{active ? (
						<button
							type="button"
							className="text-xs text-muted-foreground hover:text-foreground"
							onClick={() => onChange(ALL_DATES)}
						>
							Clear
						</button>
					) : null}
				</div>

				<div className="space-y-4 p-4">
					<div role="radiogroup" aria-label="Filter by" className="flex rounded-md border p-0.5 text-xs">
						{MODES.map((option) => (
							<button
								key={option.mode}
								type="button"
								role="radio"
								aria-checked={mode === option.mode}
								onClick={() => {
									if (option.mode !== mode) onChange(emptyOf(option.mode));
								}}
								className={cn(
									"flex-1 rounded-sm px-2 py-1 font-medium transition-colors",
									mode === option.mode
										? "bg-muted text-foreground"
										: "text-muted-foreground hover:text-foreground",
								)}
							>
								{option.label}
							</button>
						))}
					</div>

					{shown.mode === "day" ? (
						<label className="block space-y-1.5 text-xs font-medium">
							<span>Date</span>
							<Input
								type="date"
								value={shown.day}
								onChange={(event) => onChange({ mode: "day", day: event.target.value })}
							/>
						</label>
					) : null}

					{shown.mode === "range" ? (
						<div className="grid grid-cols-2 gap-2">
							<label className="block space-y-1.5 text-xs font-medium">
								<span>From</span>
								<Input
									type="date"
									value={shown.from}
									max={shown.to || undefined}
									onChange={(event) =>
										onChange({ ...shown, from: event.target.value })
									}
								/>
							</label>
							<label className="block space-y-1.5 text-xs font-medium">
								<span>To</span>
								<Input
									type="date"
									value={shown.to}
									min={shown.from || undefined}
									onChange={(event) => onChange({ ...shown, to: event.target.value })}
								/>
							</label>
						</div>
					) : null}

					{shown.mode === "month" ? (
						<label className="block space-y-1.5 text-xs font-medium">
							<span>Month</span>
							<Input
								type="month"
								value={shown.month}
								onChange={(event) => onChange({ mode: "month", month: event.target.value })}
							/>
						</label>
					) : null}

					<p className="text-xs text-muted-foreground">
						Any earlier date or month works — older calls are loaded as
						needed.
					</p>
				</div>
			</PopoverContent>
		</Popover>
	);
}
