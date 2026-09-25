import {
	DollarSign,
	Percent,
	CalendarClock,
	TrendingUp,
	Briefcase,
	HandCoins,
	ArrowUp,
	ArrowDown,
	ArrowRight,
	type LucideIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import {
	dashboardStats,
	type DashboardStat,
	type Trend,
} from "@/features/dashboard/data";

const ICONS: Record<DashboardStat["icon"], LucideIcon> = {
	outstanding: DollarSign,
	rate: Percent,
	days: CalendarClock,
	recovery: TrendingUp,
	cases: Briefcase,
	promise: HandCoins,
};

const TREND_ICON: Record<DashboardStat["trend"], LucideIcon> = {
	up: ArrowUp,
	down: ArrowDown,
	flat: ArrowRight,
};

const TONE_STYLES: Record<DashboardStat["tone"], string> = {
	good: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
	bad: "border-destructive/30 bg-destructive/10 text-destructive",
	neutral:
		"border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400",
};

type DashboardStatCardsProps = {
	/**
	 * Live values keyed by DashboardStat.key, overriding that card's value and
	 * sub-label. A key left out means that call failed, and the card renders as
	 * unavailable — the grid keeps its shape without asserting a figure.
	 */
	overrides?: Record<
		string,
		{
			value: string;
			sub?: string;
			/** Trend chip text, e.g. "4.8% from last month". Empty hides the chip. */
			deltaLabel?: string;
			trend?: Trend;
			tone?: DashboardStat["tone"];
		}
	>;
};

/** Stands in for a figure we don't have, so it can't be misread as zero. */
const UNAVAILABLE = "—";

export function DashboardStatCards({ overrides }: DashboardStatCardsProps) {
	// The mock supplies each card's identity (key, label, icon) only. Its values
	// are never shown: a missing override means the summary call failed, and a
	// zeroed amount would read as a real collections figure.
	const cards = dashboardStats.map((stat) => {
		const live = overrides?.[stat.key];
		if (!live) {
			return {
				...stat,
				value: UNAVAILABLE,
				sub: "Unavailable",
				// No chip: a trend needs a figure to be a trend about.
				deltaLabel: "",
			};
		}
		return {
			...stat,
			value: live.value,
			sub: live.sub ?? stat.sub,
			deltaLabel: live.deltaLabel ?? stat.deltaLabel,
			trend: live.trend ?? stat.trend,
			tone: live.tone ?? stat.tone,
		};
	});

	return (
		<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
			{cards.map((stat) => {
				const Icon = ICONS[stat.icon];
				const TrendIcon = TREND_ICON[stat.trend];
				return (
					<Card key={stat.key}>
						<CardContent className="flex flex-col gap-1.5">
							<div className="flex items-center justify-between">
								<p className="text-xs tracking-wide text-muted-foreground uppercase">
									{stat.label}
								</p>
								<Icon className="size-4 text-muted-foreground" />
							</div>
							<p
								className={cn(
									"text-2xl font-semibold tracking-tight tabular-nums",
									stat.value === UNAVAILABLE && "text-muted-foreground"
								)}
							>
								{stat.value}
							</p>
							<p className="text-xs text-muted-foreground">{stat.sub}</p>
							{/* No delta means no trend to show — an empty chip would read
							    as a real "flat" result. */}
							{stat.deltaLabel ? (
								<Badge
									variant="secondary"
									className={cn("w-fit gap-1", TONE_STYLES[stat.tone])}
								>
									<TrendIcon className="size-3" />
									{stat.deltaLabel}
								</Badge>
							) : null}
						</CardContent>
					</Card>
				);
			})}
		</div>
	);
}
