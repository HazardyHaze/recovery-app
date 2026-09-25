"use client";

import { Bar, BarChart, Cell, LabelList, XAxis } from "recharts";
import {
	Card,
	CardContent,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { CardMenu } from "@/features/dashboard/components/card-menu";
import {
	ChartContainer,
	ChartTooltip,
	ChartTooltipContent,
	type ChartConfig,
} from "@/components/ui/chart";
import type { AgingBucket } from "@/features/dashboard/data";

const chartConfig = {
	amount: { label: "Outstanding", color: "var(--sidebar-accent)" },
} satisfies ChartConfig;

function formatK(value: number) {
	return `RM ${Math.round(value / 1000)}K`;
}

type AgingChartProps = {
	/** Ageing buckets; empty until an endpoint exists. */
	buckets?: AgingBucket[];
};

export function AgingChart({ buckets = [] }: AgingChartProps) {
	// Highlight the largest bucket; the rest are a lighter tint.
	const maxAmount = Math.max(0, ...buckets.map((b) => b.amount));

	if (buckets.length === 0) {
		return (
			<Card className="flex h-full flex-col">
				<CardHeader>
					<CardTitle className="text-base">Aging Receivables</CardTitle>
				</CardHeader>
				<CardContent className="flex flex-1">
					<EmptyState />
				</CardContent>
			</Card>
		);
	}

	return <AgingChartBody buckets={buckets} maxAmount={maxAmount} />;
}

function AgingChartBody({
	buckets: agingReceivables,
	maxAmount,
}: {
	buckets: AgingBucket[];
	maxAmount: number;
}) {
	return (
		<Card className="h-full py-0">
			<CardContent className="grid h-full grid-cols-1 gap-6 p-6">
				{/* Left: Total Transaction-style bar chart */}
				<div>
					<div className="mb-4 flex items-start justify-between">
						<div>
							<h3 className="text-base font-semibold">
								Aging of Receivables
							</h3>
							<p className="text-sm text-muted-foreground">
								Outstanding by age
							</p>
						</div>
						<CardMenu />
					</div>

					<ChartContainer
						config={chartConfig}
						className="aspect-auto h-64 w-full"
					>
						<BarChart
							accessibilityLayer
							data={agingReceivables}
							margin={{ top: 24, left: 0, right: 0 }}
						>
							<XAxis
								dataKey="bucket"
								interval={0}
								tickLine={false}
								axisLine={false}
								tickMargin={10}
								tick={{ fontSize: 11 }}
							/>
							<ChartTooltip
								cursor={false}
								content={
									<ChartTooltipContent
										hideLabel
										formatter={(value) => formatK(Number(value))}
									/>
								}
							/>
							<Bar dataKey="amount" radius={[8, 8, 8, 8]} maxBarSize={44}>
								<LabelList
									dataKey="amount"
									position="top"
									offset={8}
									className="fill-foreground text-xs font-medium"
									formatter={(value) => formatK(Number(value))}
								/>
								{agingReceivables.map((entry) => (
									<Cell
										key={entry.bucket}
										fill="var(--sidebar-accent)"
										fillOpacity={entry.amount === maxAmount ? 1 : 0.25}
									/>
								))}
							</Bar>
						</BarChart>
					</ChartContainer>
				</div>

			</CardContent>
		</Card>
	);
}
