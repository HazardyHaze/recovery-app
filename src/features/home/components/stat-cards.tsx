import {
	Briefcase,
	CircleDollarSign,
	TrendingUp,
	CalendarCheck,
	type LucideIcon,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { stats, type StatCard, type StatPart } from "@/features/home/data";

const ICONS: Record<StatCard["icon"], LucideIcon> = {
	assigned: Briefcase,
	outstanding: CircleDollarSign,
	settled: TrendingUp,
	promises: CalendarCheck,
};

const TONES: Record<StatCard["tone"], string> = {
	blue: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
	amber: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
	emerald: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
	violet: "bg-violet-500/10 text-violet-600 dark:text-violet-400",
};

type StatCardsProps = {
	/**
	 * Live values keyed by StatCard.key, each overriding that card's value and
	 * caption. A key left out means that call failed, and the card renders as
	 * unavailable — the grid keeps its shape without asserting a figure.
	 *
	 * `parts` replaces the single figure with several labelled ones, split by a
	 * divider; `value` is still required as the fallback.
	 */
	overrides?: Record<
		string,
		{ value: string; caption?: string; parts?: StatPart[] }
	>;
};

/** Stands in for a figure we don't have, so it can't be misread as zero. */
const UNAVAILABLE = "—";

export function StatCards({ overrides }: StatCardsProps) {
	// The mock supplies each card's identity (key, label, icon, tone) only. Its
	// values are never shown: a missing override means the call failed, and
	// "RM 0.00" would read as a real balance rather than a missing one.
	const cards = stats.map((stat) => {
		const live = overrides?.[stat.key];
		if (!live) {
			return {
				...stat,
				value: UNAVAILABLE,
				caption: "Unavailable",
				// Declared so both branches share a shape; a failed call has no parts
				// to split.
				parts: undefined as StatPart[] | undefined,
			};
		}
		return {
			...stat,
			value: live.value,
			caption: live.caption ?? stat.caption,
			parts: live.parts,
		};
	});

	return (
		<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
			{cards.map((stat) => {
				const Icon = ICONS[stat.icon];
				return (
					<Card key={stat.key}>
						<CardContent className="flex items-center gap-3">
							<div
								className={cn(
									"flex size-10 shrink-0 items-center justify-center rounded-full",
									TONES[stat.tone]
								)}
							>
								<Icon className="size-5" />
							</div>
							<div className="min-w-0">
								<p className="text-xs text-muted-foreground">
									{stat.label}
								</p>
								{stat.parts ? (
									// Two figures that only mean something together, split by a
									// rule rather than stacked. No caption row — each part
									// carries its own label.
									<div className="mt-0.5 flex items-center gap-3">
										{stat.parts.map((part, index) => (
											<div
												key={part.label}
												className={cn("min-w-0", index > 0 && "border-l pl-3")}
											>
												<p className="truncate text-xl font-semibold tabular-nums">
													{part.value}
												</p>
												<p className="truncate text-xs text-muted-foreground">
													{part.label}
												</p>
											</div>
										))}
									</div>
								) : (
									<>
										<p
											className={cn(
												"truncate text-xl font-semibold tabular-nums",
												stat.value === UNAVAILABLE && "text-muted-foreground"
											)}
										>
											{stat.value}
										</p>
										<p className="text-xs text-muted-foreground">
											{stat.caption}
										</p>
									</>
								)}
							</div>
						</CardContent>
					</Card>
				);
			})}
		</div>
	);
}
