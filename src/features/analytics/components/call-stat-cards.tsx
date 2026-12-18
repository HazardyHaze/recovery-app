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
	up: "text-emerald-700 dark:text-emerald-400",
	down: "text-red-700 dark:text-red-400",
	flat: "text-muted-foreground",
	new: "text-muted-foreground",
};

type CallStatsBarProps = {
	stats: CallStat[];
};

/**
 * The page's headline figures in one line, for the app header beside the
 * "Call Analytics" title — so the call log below gets the page to itself.
 * Each figure keeps its week-over-week change; the full wording ("vs last
 * week") is in its tooltip, as the header has no room to spell it out.
 */
export function CallStatsBar({ stats }: CallStatsBarProps) {
	return (
		<dl className="flex items-center gap-5 whitespace-nowrap">
			{stats.map((stat) => {
				const Icon = ICONS[stat.icon];
				const TrendIcon = TREND_ICONS[stat.trend];
				return (
					<div
						key={stat.key}
						className="flex items-center gap-1.5 text-xs"
						title={
							stat.trend === "new"
								? `${stat.label}: ${stat.value} — ${stat.delta}`
								: `${stat.label}: ${stat.value} — ${stat.delta} vs last week`
						}
					>
						<Icon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
						<dt className="text-muted-foreground">{stat.label}</dt>
						<dd className="font-semibold tabular-nums">{stat.value}</dd>
						<dd
							className={cn(
								"flex items-center gap-0.5 tabular-nums",
								TREND_STYLES[stat.trend],
							)}
						>
							<TrendIcon className="size-3" aria-hidden />
							{stat.trend === "new" ? null : stat.delta}
							<span className="sr-only">
								{stat.trend === "new" ? stat.delta : " vs last week"}
							</span>
						</dd>
					</div>
				);
			})}
		</dl>
	);
}
