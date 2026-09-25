"use client";

import { Cell, Label, Pie, PieChart } from "recharts";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { CardMenu } from "@/features/dashboard/components/card-menu";
import {
	ChartContainer,
	ChartTooltip,
	ChartTooltipContent,
	type ChartConfig,
} from "@/components/ui/chart";
import type { CallOutcomeShare } from "@/features/dashboard/data";

type CallOutcomesChartProps = {
	/** Slices ordered largest first; empty if the call failed. */
	outcomes?: CallOutcomeShare[];
};

export function CallOutcomesChart({
	outcomes = [],
}: CallOutcomesChartProps) {
	const totalCalls = outcomes.reduce((sum, slice) => sum + slice.count, 0);

	// Built from the response, so a new outcome code needs no code change.
	const chartConfig = outcomes.reduce((acc, slice) => {
		acc[slice.label] = { label: slice.label, color: slice.color };
		return acc;
	}, {} as ChartConfig);

	if (outcomes.length === 0) {
		return (
			<Card className="flex h-full flex-col">
				<CardContent className="flex flex-1 flex-col">
					<div className="flex items-start justify-between gap-2">
						<p className="text-base font-semibold">Call Outcomes</p>
						<CardMenu orientation="horizontal" />
					</div>
					<EmptyState />
				</CardContent>
			</Card>
		);
	}

	return (
		<Card className="flex h-full flex-col">
			<CardContent className="flex flex-1 flex-col">
				{/* Header */}
				<div className="flex items-start justify-between gap-2">
					<p className="text-base font-semibold">Call Outcomes</p>
					<CardMenu orientation="horizontal" />
				</div>

				{/* Donut */}
				<ChartContainer
					config={chartConfig}
					className="mx-auto aspect-square w-full max-w-56"
				>
					<PieChart>
						<ChartTooltip
							cursor={false}
							content={<ChartTooltipContent nameKey="label" hideLabel />}
						/>
						<Pie
							data={outcomes}
							dataKey="count"
							nameKey="label"
							innerRadius={60}
							outerRadius={90}
							paddingAngle={2}
							strokeWidth={2}
						>
							{outcomes.map((slice) => (
								<Cell key={slice.id} fill={slice.color} />
							))}
							<Label
								content={({ viewBox }) => {
									if (!viewBox || !("cx" in viewBox)) return null;
									return (
										<text
											x={viewBox.cx}
											y={viewBox.cy}
											textAnchor="middle"
											dominantBaseline="middle"
										>
											<tspan
												x={viewBox.cx}
												y={viewBox.cy}
												className="fill-foreground text-2xl font-semibold"
											>
												{totalCalls.toLocaleString("en-MY")}
											</tspan>
											<tspan
												x={viewBox.cx}
												y={(viewBox.cy ?? 0) + 20}
												className="fill-muted-foreground text-xs"
											>
												cases
											</tspan>
										</text>
									);
								}}
							/>
						</Pie>
					</PieChart>
				</ChartContainer>

				{/* Legend */}
				<ul className="mt-2 flex flex-col gap-1.5">
					{outcomes.map((slice) => (
						<li
							key={slice.id}
							className="flex items-center justify-between gap-2 text-sm"
						>
							<span className="flex min-w-0 items-center gap-2">
								<span
									className="size-2.5 shrink-0 rounded-sm"
									style={{ backgroundColor: slice.color }}
								/>
								<span className="truncate text-muted-foreground">
									{slice.label}
								</span>
							</span>
							<span className="shrink-0 font-medium tabular-nums">
								{slice.count}
							</span>
						</li>
					))}
				</ul>
			</CardContent>
		</Card>
	);
}
