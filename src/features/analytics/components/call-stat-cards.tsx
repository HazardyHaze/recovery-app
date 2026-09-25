import {
	Phone,
	PhoneCall,
	Percent,
	Timer,
	Clock,
	TrendingUp,
	TrendingDown,
	Minus,
	Sparkles,
	type LucideIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { CallStat } from "@/features/analytics/data";

const ICONS: Record<CallStat["icon"], LucideIcon> = {
	calls: Phone,
	connected: PhoneCall,
	rate: Percent,
	duration: Timer,
	"total-duration": Clock,
};

const TREND_ICONS: Record<CallStat["trend"], LucideIcon> = {
	up: TrendingUp,
	down: TrendingDown,
	flat: Minus,
	// Sparkles, not an arrow: there is no prior week to have risen from.
	new: Sparkles,
};

/**
 * More calls is always the good direction here, so up is green throughout.
 *
 * "New" is deliberately neutral rather than green: a zero baseline is usually
 * the dialer having been idle last week, which is not an achievement to
 * celebrate in the same colour as real growth.
 */
const TREND_STYLES: Record<CallStat["trend"], string> = {
	up: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
	down: "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-400",
	flat: "border-border bg-muted text-muted-foreground",
	new: "border-border bg-muted text-muted-foreground",
};

type CallStatCardsProps = {
	stats: CallStat[];
};

export function CallStatCards({ stats }: CallStatCardsProps) {
	return (
		<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
			{stats.map((stat) => {
				const Icon = ICONS[stat.icon];
				const TrendIcon = TREND_ICONS[stat.trend];
				return (
					<Card key={stat.key}>
						<CardContent className="flex flex-col gap-2">
							<div className="flex items-center justify-between">
								<p className="text-xs tracking-wide text-muted-foreground uppercase">
									{stat.label}
								</p>
								<Icon className="size-4 text-muted-foreground" />
							</div>
							<p className="text-2xl font-semibold tabular-nums">
								{stat.value}
							</p>
							{/* "vs last week" spelled out beside the chip: a bare "+12%"
							    gives no baseline, and the comparison window is the one
							    thing a reader has to assume otherwise. Omitted for "New
							    this week", which already names its own period. */}
							<div className="flex items-center gap-1.5">
								<Badge
									variant="secondary"
									className={cn("w-fit", TREND_STYLES[stat.trend])}
								>
									<TrendIcon className="size-3" />
									{stat.delta}
								</Badge>
								{stat.trend !== "new" && (
									<span className="text-xs text-muted-foreground">
										vs last week
									</span>
								)}
							</div>
						</CardContent>
					</Card>
				);
			})}
		</div>
	);
}
