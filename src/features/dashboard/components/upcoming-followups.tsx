import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { CardMenu } from "@/features/dashboard/components/card-menu";
import type { FollowUp } from "@/features/dashboard/data";

type UpcomingFollowUpsProps = {
	/**
	 * Soonest first. `undefined` means the call failed or no endpoint exists
	 * yet; `[]` means the endpoint answered and there genuinely are none — the
	 * two get different messages.
	 */
	followUps?: FollowUp[];
};

export function UpcomingFollowUps({ followUps }: UpcomingFollowUpsProps) {
	const rows = followUps ?? [];

	return (
		<Card className="flex h-full flex-col gap-0 py-0">
			<CardHeader className="flex flex-row items-start justify-between gap-2 py-4">
				<CardTitle className="text-base">Upcoming Follow-ups</CardTitle>
				<CardMenu orientation="horizontal" />
			</CardHeader>
			{/* flex, not just flex-1: EmptyState fills its parent with flex-1, which
			    needs a flex container to expand within. */}
			<CardContent className="flex flex-1 flex-col pb-4">
				{rows.length === 0 ? (
					<EmptyState
						message={
							followUps === undefined
								? "No data available yet."
								: "No upcoming follow-ups."
						}
					/>
				) : (
					<ul className="divide-y divide-border">
						{rows.map((item) => (
							<li
								key={item.label}
								className="flex items-center justify-between gap-2 py-2.5 text-sm"
							>
								<span className="truncate">{item.label}</span>
								<span className="shrink-0 font-medium text-muted-foreground tabular-nums">
									{item.date}
								</span>
							</li>
						))}
					</ul>
				)}
			</CardContent>
		</Card>
	);
}
