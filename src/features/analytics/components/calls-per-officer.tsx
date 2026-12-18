"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { collectorTextTone } from "@/components/ui/collector-avatar";
import type {
	CallsPerOfficer as CallsPerOfficerData,
	OfficerCalls,
} from "@/features/analytics/data";

type View = "day" | "total";

type CallsPerOfficerProps = {
	/** Undefined when the analytics call failed. */
	data?: CallsPerOfficerData;
	className?: string;
};

export function CallsPerOfficer({ data, className }: CallsPerOfficerProps) {
	const [view, setView] = useState<View>("day");
	const days = data?.days ?? [];
	// Opens on today; `days` is newest first, so index 0 is the latest day.
	const [dayIndex, setDayIndex] = useState(() =>
		Math.max(
			0,
			days.findIndex((day) => day.key === data?.today),
		),
	);

	const day = days[dayIndex];
	const officers: OfficerCalls[] =
		view === "total" ? (data?.total ?? []) : (day?.officers ?? []);
	const isToday = day?.key === data?.today;

	// Scale bars against the busiest officer so relative volume is visible.
	const maxTotal = Math.max(...officers.map((o) => o.total), 1);

	return (
		<Card className={cn("flex h-[21rem] flex-col gap-0 py-0", className)}>
			<CardHeader className="flex flex-row items-start justify-between gap-2 py-4">
				<div className="min-w-0">
					<p className="text-xs tracking-wide text-muted-foreground uppercase">
						By Agent
					</p>
					<h3 className="text-sm font-semibold">Calls per Officer</h3>
				</div>
				{/* Segmented toggle: per-day (default) or all-time. */}
				<div
					role="radiogroup"
					aria-label="Period"
					className="flex shrink-0 rounded-md border p-0.5 text-xs"
				>
					{(
						[
							["day", "Day"],
							["total", "Total"],
						] as const
					).map(([value, label]) => (
						<button
							key={value}
							type="button"
							role="radio"
							aria-checked={view === value}
							onClick={() => setView(value)}
							className={cn(
								"rounded-sm px-2 py-0.5 font-medium transition-colors focus-visible:ring-2 focus-visible:ring-(--sidebar-accent) focus-visible:outline-none",
								view === value
									? "bg-muted text-foreground"
									: "text-muted-foreground hover:text-foreground",
							)}
						>
							{label}
						</button>
					))}
				</div>
			</CardHeader>

			{view === "day" && day ? (
				<div className="-mt-2 flex items-center justify-between gap-2 px-4 pb-2">
					<Button
						type="button"
						variant="ghost"
						size="icon-xs"
						// Older days sit later in the newest-first list.
						onClick={() => setDayIndex((i) => i + 1)}
						disabled={dayIndex >= days.length - 1}
						aria-label="Previous day"
					>
						<ChevronLeft />
					</Button>
					<span className="text-xs font-medium tabular-nums">
						{isToday ? `Today · ${day.label}` : day.label}
					</span>
					<Button
						type="button"
						variant="ghost"
						size="icon-xs"
						onClick={() => setDayIndex((i) => i - 1)}
						disabled={dayIndex <= 0}
						aria-label="Next day"
					>
						<ChevronRight />
					</Button>
				</div>
			) : null}

			<CardContent className="flex flex-1 flex-col gap-4 overflow-y-auto pb-4">
				{officers.length === 0 && (
					<div className="flex flex-1 items-center justify-center text-sm text-muted-foreground">
						{view === "day" && day
							? isToday
								? "No calls today yet"
								: "No calls this day"
							: "No data"}
					</div>
				)}
				{officers.map((officer) => {
					const totalPct = (officer.total / maxTotal) * 100;
					const connectedPct =
						officer.total > 0
							? (officer.connected / officer.total) * totalPct
							: 0;
					return (
						<div key={officer.name} className="flex flex-col gap-1.5">
							<div className="flex items-center justify-between gap-2 text-sm">
								{/* In the collector's colour, matching their badge on the
								    case lists and the call log. */}
								<span
									className={cn(
										"truncate font-medium",
										collectorTextTone(officer.officerId, officer.name),
									)}
								>
									{officer.name}
								</span>
								<span className="shrink-0 text-xs text-muted-foreground tabular-nums">
									{officer.connected}/{officer.total}
								</span>
							</div>
							{/* Light-blue total track with a solid brand-blue connected fill */}
							<div className="relative h-2 w-full overflow-hidden rounded-full bg-muted">
								<div
									className="absolute inset-y-0 left-0 rounded-full bg-(--sidebar-accent)/25"
									style={{ width: `${totalPct}%` }}
								/>
								<div
									className="absolute inset-y-0 left-0 rounded-full bg-(--sidebar-accent)"
									style={{ width: `${connectedPct}%` }}
								/>
							</div>
						</div>
					);
				})}

				<div className="mt-auto flex items-center justify-center gap-4 pt-2 text-xs text-muted-foreground">
					<span className="flex items-center gap-1.5">
						<span className="size-2 rounded-full bg-(--sidebar-accent)" />
						Connected
					</span>
					<span className="flex items-center gap-1.5">
						<span className="size-2 rounded-full bg-(--sidebar-accent)/25" />
						Total
					</span>
				</div>
			</CardContent>
		</Card>
	);
}
