"use client";

import { Bar, BarChart, Cell, YAxis, ResponsiveContainer } from "recharts";
import { Crown, Medal, Award, type LucideIcon } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/utils";
import { CardMenu } from "@/features/dashboard/components/card-menu";
import type { CollectorRank } from "@/features/dashboard/data";

/** Compact Ringgit: "RM 1.29M" past a million, "RM 681K" below it. */
function formatK(value: number) {
	if (Math.abs(value) >= 1_000_000) {
		return `RM ${(value / 1_000_000).toFixed(2)}M`;
	}
	return `RM ${Math.round(value / 1000)}K`;
}

function initials(name: string) {
	const [first = "", second = ""] = name.trim().split(/\s+/);
	return (first[0] ?? "") + (second[0] ?? "");
}

/** "1st", "2nd", "3rd", "4th"… for any rank. */
function ordinal(rank: number): string {
	const suffix =
		rank % 100 >= 11 && rank % 100 <= 13
			? "th"
			: (["th", "st", "nd", "rd"][rank % 10] ?? "th");
	return `${rank}${suffix}`;
}

// Solid → lighter by rank (leader is most saturated).
const BAR_OPACITY = [1, 0.55, 0.3];

// Rank badges: crown for 1st, medal for 2nd, award for 3rd.
const RANK_ICON: LucideIcon[] = [Crown, Medal, Award];
const RANK_ICON_COLOR = [
	"text-amber-500", // gold
	"text-slate-400", // silver
	"text-amber-700 dark:text-amber-600", // bronze
];

/** All three podium bars in one chart so they cluster tightly. */
function PodiumBars({
	podium,
	maxCollected,
}: {
	podium: CollectorRank[];
	maxCollected: number;
}) {
	// Plotted on a square-root scale: collections span an order of magnitude
	// (RM 1.29M vs RM 128K), so a linear axis from zero leaves 3rd place a 13px
	// sliver. Sqrt keeps the ranking order but lifts the smaller bars into view.
	// The exact figure is printed above each bar, so the axis only conveys rank.
	const data = podium.map((collector) => ({
		name: collector.name,
		value: Math.sqrt(collector.collected),
	}));

	return (
		<ResponsiveContainer width="100%" height="100%">
			<BarChart data={data} margin={{ top: 0, right: 0, bottom: 0, left: 0 }}>
				<YAxis hide domain={[0, Math.sqrt(maxCollected)]} />
				<Bar dataKey="value" barSize={90} radius={[8, 8, 8, 8]}>
					{podium.map((collector) => (
						<Cell
							key={collector.id}
							fill="var(--sidebar-accent)"
							fillOpacity={BAR_OPACITY[collector.rank - 1]}
						/>
					))}
				</Bar>
			</BarChart>
		</ResponsiveContainer>
	);
}

type TopCollectorsChartProps = {
	/** Ranked by amount collected, highest first; empty if the call failed. */
	collectors?: CollectorRank[];
};

export function TopCollectorsChart({
	collectors = [],
}: TopCollectorsChartProps) {
	// Already sorted by RANK from the API, so slice rather than re-sort.
	const top3 = collectors.slice(0, 3);
	const rest = collectors.slice(3);
	const totalCollected = collectors.reduce(
		(sum, collector) => sum + collector.collected,
		0,
	);
	const maxCollected = Math.max(1, ...top3.map((c) => c.collected));

	// Podium order: 3rd (left), 1st (middle), 2nd (right).
	const podium = [top3[2], top3[0], top3[1]].filter(Boolean);

	if (collectors.length === 0) {
		return (
			<Card className="flex h-full flex-col">
				<CardContent className="flex flex-1 flex-col">
					<span className="text-base font-semibold">Top Collectors</span>
					<EmptyState />
				</CardContent>
			</Card>
		);
	}

	return (
		<Card className="flex h-full flex-col">
			<CardContent className="flex flex-1 flex-col gap-6">
				{/* Header + headline total, grouped with a divider beneath */}
				<div className="flex flex-col gap-2 border-b pb-4">
					<div className="flex items-start justify-between gap-2">
						<span className="text-base font-semibold">Top Collectors</span>
						<CardMenu orientation="horizontal" />
					</div>
					<div className="flex items-baseline gap-2">
						<span className="text-2xl font-semibold tabular-nums">
							{formatK(totalCollected)}
						</span>
						<span className="rounded-md bg-muted px-1.5 py-0.5 text-xs font-medium text-muted-foreground">
							{collectors.length} collectors
						</span>
					</div>
				</div>

				{/* Breakdown: continuous vertical dividers span names → bars → deltas */}
				<div className="relative flex flex-col gap-4">
					<span
						aria-hidden
						className="pointer-events-none absolute inset-y-0 left-1/3 w-px bg-border"
					/>
					<span
						aria-hidden
						className="pointer-events-none absolute inset-y-0 left-2/3 w-px bg-border"
					/>

					{/* Name + value row */}
					<div className="grid grid-cols-3">
						{podium.map((collector) => {
							const RankIcon = RANK_ICON[collector.rank - 1];
							return (
								<div
									key={collector.id}
									className="flex flex-col items-center px-3 text-center first:pl-0 last:pr-0"
								>
									{RankIcon ? (
										<RankIcon
											className={cn(
												"mb-1 size-4",
												RANK_ICON_COLOR[collector.rank - 1],
											)}
										/>
									) : null}
									<p className="truncate text-sm text-muted-foreground">
										{collector.name}
									</p>
									<p className="mt-1 text-xl font-semibold tabular-nums">
										{formatK(collector.collected)}
									</p>
								</div>
							);
						})}
					</div>

					{/* One shared chart — bars cluster together */}
					<div className="h-32">
						<PodiumBars podium={podium} maxCollected={maxCollected} />
					</div>

					{/* Week-over-week change: no endpoint supplies it yet. */}
					<div className="grid grid-cols-3">
						{podium.map((collector) => (
							<p
								key={collector.id}
								className="flex flex-wrap items-center justify-center gap-x-1 px-3 text-xs first:pl-0 last:pr-0"
							>
								<span className="font-medium text-muted-foreground tabular-nums">
									—
								</span>
								<span className="text-muted-foreground">vs last week</span>
							</p>
						))}
					</div>
				</div>

				{/* 4th, 5th … collectors as compact list rows (no bars) */}
				{/* Capped to roughly two rows (4th and 5th); 6th onward scrolls, so
				    the card height doesn't grow with the number of collectors. */}
				<div className="scrollbar-thin flex max-h-[7.5rem] flex-col gap-3 overflow-y-auto border-t pt-4">
					{rest.map((collector) => (
						<div key={collector.id} className="flex items-center gap-3">
							<Avatar className="size-9">
								<AvatarImage src={collector.avatar} alt={collector.name} />
								<AvatarFallback className="bg-(--sidebar-accent)/10 text-xs font-medium text-(--sidebar-accent)">
									{initials(collector.name)}
								</AvatarFallback>
							</Avatar>
							<div className="min-w-0 flex-1">
								<p className="truncate text-sm font-medium">{collector.name}</p>
								<p className="text-xs text-muted-foreground">
									{ordinal(collector.rank)} place
								</p>
							</div>
							<span className="text-sm font-semibold tabular-nums">
								{formatK(collector.collected)}
							</span>
							<div className="flex items-center gap-1.5">
								<span className="rounded-md bg-muted px-1.5 py-0.5 text-xs font-medium text-muted-foreground tabular-nums">
									—
								</span>
								<span className="hidden text-xs text-muted-foreground sm:inline">
									vs last week
								</span>
							</div>
						</div>
					))}
				</div>
			</CardContent>
		</Card>
	);
}
