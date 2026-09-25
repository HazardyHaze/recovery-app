"use client";

import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
	ChartContainer,
	ChartTooltip,
	ChartTooltipContent,
	ChartLegend,
	ChartLegendContent,
	type ChartConfig,
} from "@/components/ui/chart";
import type { CallsPerDayPoint } from "@/features/analytics/data";

const chartConfig = {
	total: { label: "Total", color: "var(--color-chart-total)" },
	connected: { label: "Connected", color: "var(--color-chart-connected)" },
} satisfies ChartConfig;

type CallsPerDayChartProps = {
	points: CallsPerDayPoint[];
	/** Every call in the log, shown beside the header. */
	total: number;
};

export function CallsPerDayChart({ points, total }: CallsPerDayChartProps) {
	return (
		<Card
			className="flex h-[21rem] flex-col gap-0 py-0 [--color-chart-total:#1c4d8d] [--color-chart-connected:#22c55e]"
		>
			<CardHeader className="flex flex-row items-start justify-between gap-2 py-4">
				<div>
					<p className="text-xs tracking-wide text-muted-foreground uppercase">
						Volume
					</p>
					<h3 className="text-sm font-semibold">Calls per Day</h3>
				</div>
				<p className="text-xs text-muted-foreground">
					TOTAL:{" "}
					<span className="font-medium tabular-nums">
						{total.toLocaleString()}
					</span>
				</p>
			</CardHeader>
			<CardContent className="flex flex-1 flex-col pb-4">
				{points.length === 0 ? (
					<div className="flex flex-1 items-center justify-center text-sm text-muted-foreground">
						No data
					</div>
				) : (
				<ChartContainer
					config={chartConfig}
					// min-h-48, not min-h-0: `h-full` inside a flex-1 column resolves
				// against a parent with no settled height, so Recharts measured -1 and
				// refused to draw. A floor gives it something real to grow from.
				className="aspect-auto h-full min-h-48 w-full flex-1"
				>
					<AreaChart data={points} margin={{ left: 4, right: 8, top: 8 }}>
						<defs>
							<linearGradient id="fillTotal" x1="0" y1="0" x2="0" y2="1">
								<stop offset="5%" stopColor="var(--color-total)" stopOpacity={0.4} />
								<stop offset="95%" stopColor="var(--color-total)" stopOpacity={0.05} />
							</linearGradient>
							<linearGradient id="fillConnected" x1="0" y1="0" x2="0" y2="1">
								<stop offset="5%" stopColor="var(--color-connected)" stopOpacity={0.4} />
								<stop offset="95%" stopColor="var(--color-connected)" stopOpacity={0.05} />
							</linearGradient>
						</defs>
						<CartesianGrid vertical={false} />
						<XAxis
							dataKey="date"
							tickLine={false}
							axisLine={false}
							tickMargin={8}
						/>
						<YAxis
							tickLine={false}
							axisLine={false}
							tickMargin={8}
							width={28}
							domain={[0, (dataMax: number) => Math.ceil((dataMax + 2) / 5) * 5]}
						/>
						<ChartTooltip cursor content={<ChartTooltipContent />} />
						<Area
							dataKey="total"
							type="monotone"
							stroke="var(--color-total)"
							strokeWidth={2}
							fill="url(#fillTotal)"
						/>
						<Area
							dataKey="connected"
							type="monotone"
							stroke="var(--color-connected)"
							strokeWidth={2}
							fill="url(#fillConnected)"
						/>
						<ChartLegend content={<ChartLegendContent />} />
					</AreaChart>
				</ChartContainer>
				)}
			</CardContent>
		</Card>
	);
}
