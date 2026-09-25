import { ArrowUpRight } from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { WeeklyDuration } from "@/features/analytics/data";

/** Compact bar label — "5h 23m" / "23m" / "45s". */
function shortDuration(secs: number): string {
	const h = Math.floor(secs / 3600);
	const m = Math.floor((secs % 3600) / 60);
	if (h > 0) return `${h}h ${m}m`;
	if (m > 0) return `${m}m`;
	return `${secs}s`;
}

type ProgressCardProps = {
	weekly?: WeeklyDuration;
};

export function ProgressCard({ weekly }: ProgressCardProps) {
	const days = weekly?.days ?? [];
	// Bars are scaled against the busiest day, so a quiet week still reads.
	const peak = Math.max(...days.map((d) => d.seconds), 1);

	return (
		<Card className="flex h-[21rem] flex-col">
			<CardHeader className="flex flex-row items-center justify-between gap-2">
				<h3 className="text-sm font-semibold">Progress</h3>
				<ArrowUpRight className="size-4 text-muted-foreground" />
			</CardHeader>
			<CardContent className="flex flex-1 flex-col justify-between gap-6">
				{/* items-end, not items-baseline: the caption is two short lines, and
				    baseline-aligning it to a 4xl number hangs the second line below
				    the figure rather than beside it. */}
				<div className="flex items-end gap-3">
					<span className="text-4xl leading-none font-semibold tabular-nums">
						{weekly?.total ?? "0 Sec"}
					</span>
					<span className="text-xs leading-snug text-muted-foreground">
						Call duration
						<br />
						this week
					</span>
				</div>

				{/* Bars grow from a centre baseline, mirroring the legacy card. */}
				<div className="relative flex flex-1 items-center justify-between gap-1">
					<div className="absolute inset-x-0 top-1/2 h-px bg-border" />
					{days.map((day, i) => {
						// Floor at 12% so a day with a handful of seconds is still a
						// visible mark rather than a hairline. Capped at 52% rather than
						// 60 so the peak day's badge still clears the bar's cap.
						const height =
							day.seconds > 0
								? Math.max((day.seconds / peak) * 52, 12)
								: 0;
						return (
							// group/day drives the hover label on the other days. The whole
							// column is the hover target, not just the bar — a 12px-tall bar
							// is a hard thing to aim at.
							<div
								key={i}
								className="group/day relative flex h-full flex-1 items-center justify-center"
							>
								{/* Today's figure is always shown; the others appear on hover.
								    Same markup either way, so a hovered day reads exactly like
								    today rather than as a different kind of label. mb-2 clears
								    the bar's rounded cap — anchored at the bar's exact top
								    edge, the badge sat right on it. */}
								{day.seconds > 0 && (
									<span
										className={cn(
											"absolute z-10 mb-2 rounded-lg px-1.5 py-0.5 text-[0.62rem] font-bold whitespace-nowrap",
											day.active
												? "bg-(--sidebar-accent) text-(--sidebar-accent-foreground)"
												: // Muted chip for the rest, matching their muted bars.
													"bg-muted text-foreground opacity-0 transition-opacity group-hover/day:opacity-100"
										)}
										style={{ bottom: `calc(50% + ${height / 2}%)` }}
									>
										{shortDuration(day.seconds)}
									</span>
								)}
								{/* Other days are muted rather than solid: a white bar on the
								    peak day would otherwise out-shout today's accent one and
								    invert which day the card is drawing attention to. */}
								{day.seconds > 0 && (
									<span
										className={cn(
											"absolute top-1/2 w-3 -translate-y-1/2 rounded-full",
											day.active
												? "bg-(--sidebar-accent)"
												: // Brightens with its label, so the whole column reacts
													// rather than a chip appearing over a static bar.
													"bg-muted-foreground/40 transition-colors group-hover/day:bg-muted-foreground/70"
										)}
										style={{ height: `${height}%` }}
									/>
								)}
								<span
									className={cn(
										"absolute bottom-0 size-2 rounded-full",
										day.active
											? "bg-(--sidebar-accent)"
											: day.seconds > 0
												? "bg-muted-foreground/60"
												: "bg-muted-foreground/30"
									)}
								/>
							</div>
						);
					})}
				</div>

				<div className="flex items-center justify-between">
					{days.map((day, i) => (
						<span
							key={i}
							// Today is marked by weight, not the accent: #1c4d8d is too dark
							// for 12px text on the card, where the bar and dot carry it fine.
							className={cn(
								"flex-1 text-center text-xs",
								day.active
									? "font-semibold text-foreground"
									: "text-muted-foreground"
							)}
						>
							{day.label}
						</span>
					))}
				</div>
			</CardContent>
		</Card>
	);
}
