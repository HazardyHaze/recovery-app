"use client";

import {
	Area,
	ComposedChart,
	CartesianGrid,
	XAxis,
	YAxis,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import {
	ChartContainer,
	ChartTooltip,
	ChartTooltipContent,
	ChartLegend,
	ChartLegendContent,
	type ChartConfig,
} from "@/components/ui/chart";
import type { CollectionsMonth } from "@/features/dashboard/data";

/** Line colour per entity, in the order entities come back from the API. */
const ENTITY_COLORS = ["var(--color-chart-jp)", "var(--color-chart-kww)"];

function formatK(value: number) {
	return `RM ${Math.round(value / 1000)}K`;
}

type CollectionsTrendChartProps = {
	/** One point per month; empty if the call failed. */
	months?: CollectionsMonth[];
	/** Entity keys present on each point, e.g. ["JP", "KWW"]. */
	entities?: string[];
};

export function CollectionsTrendChart({
	months = [],
	entities = [],
}: CollectionsTrendChartProps) {
	// Built from whatever entities the API returned rather than hardcoded, so a
	// new lending entity appears without a code change.
	const chartConfig: ChartConfig = Object.fromEntries(
		entities.map((entity, index) => [
			entity,
			{
				label: entity,
				color: ENTITY_COLORS[index % ENTITY_COLORS.length],
			},
		]),
	);

	if (months.length === 0) {
		return (
			<Card className="flex h-full flex-col">
				<CardHeader>
					<CardTitle className="text-base">Monthly Collections Trend</CardTitle>
				</CardHeader>
				<CardContent className="flex flex-1">
					<EmptyState />
				</CardContent>
			</Card>
		);
	}

	// JP takes the app's accent blue; KWW an amber that reads clearly against it
	// in both themes.
	return (
		<Card className="flex h-full flex-col [--color-chart-jp:var(--sidebar-accent)] [--color-chart-kww:#f59e0b]">
			<CardHeader>
				<CardTitle className="text-base">Monthly Collections Trend</CardTitle>
			</CardHeader>
			<CardContent className="flex-1">
				<ChartContainer
					config={chartConfig}
					className="aspect-auto h-72 w-full"
				>
					<ComposedChart
						data={months}
						margin={{ left: 8, right: 8, top: 8 }}
					>
						{/* One gradient per entity, keyed by name so each Area fades in
						    its own colour. */}
						<defs>
							{entities.map((entity) => (
								<linearGradient
									key={entity}
									id={`fill-${entity}`}
									x1="0"
									y1="0"
									x2="0"
									y2="1"
								>
									{/* Kept subtle: two overlapping fills at a heavier opacity
									    muddy each other where the series cross. */}
									<stop
										offset="0%"
										stopColor={`var(--color-${entity})`}
										stopOpacity={0.18}
									/>
									<stop
										offset="100%"
										stopColor={`var(--color-${entity})`}
										stopOpacity={0}
									/>
								</linearGradient>
							))}
						</defs>
						<CartesianGrid vertical={false} />
						<XAxis
							dataKey="month"
							tickLine={false}
							axisLine={false}
							tickMargin={8}
						/>
						<YAxis
							tickLine={false}
							axisLine={false}
							tickMargin={8}
							width={48}
							tickFormatter={formatK}
						/>
						<ChartTooltip
							content={
								<ChartTooltipContent
									// The axis shows a short year; the tooltip shows it in full.
									labelFormatter={(_label, payload) =>
										payload?.[0]?.payload?.monthFull ?? _label
									}
									// A formatter replaces the whole row, swatch and name
									// included — so render the entity name here too.
									formatter={(value, name, item) => (
										<>
											<div
												className="size-2.5 shrink-0 rounded-[2px]"
												style={{ backgroundColor: item?.color }}
											/>
											<div className="flex flex-1 justify-between gap-3 leading-none">
												<span className="text-muted-foreground">{name}</span>
												<span className="font-medium tabular-nums">
													{formatK(Number(value))}
												</span>
											</div>
										</>
									)}
								/>
							}
						/>
						{/* One shaded area per lending entity. No total series, and no
						    target line — the endpoint carries no target figure. */}
						{entities.map((entity) => (
							<Area
								key={entity}
								dataKey={entity}
								type="monotone"
								stroke={`var(--color-${entity})`}
								strokeWidth={2}
								fill={`url(#fill-${entity})`}
								dot={false}
							/>
						))}
						<ChartLegend content={<ChartLegendContent />} />
					</ComposedChart>
				</ChartContainer>
			</CardContent>
		</Card>
	);
}
